/**
 * Tests for the editor operations. They run without Obsidian: the operations
 * only need an editor state and a way to dispatch changes.
 * Run with `npm test`.
 */
import { EditorSelection, EditorState, type TransactionSpec } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { deleteBlock, duplicateBlock, fixHighlightsInLines, hasBackgroundSpan, selectionTouchesHtml, setBackgroundSpan, setBlockTextColor, setTextColor, insertBlockWithMenu, insertLine, moveBlock, moveLinesTo, prepareBlockLine, toggleWrap, turnInto } from "../src/ops";
import { detectBlockType, handleBlockAt, type BlockTypeId } from "../src/blocks";
import { Text } from "@codemirror/state";

/** Document with `|` marking the cursor, or `[` and `]` marking a selection. */
function makeView(marked: string): EditorView {
	let doc = marked;
	let anchor: number;
	let head: number;
	if (doc.includes("|")) {
		anchor = head = doc.indexOf("|");
		doc = doc.replace("|", "");
	} else {
		anchor = doc.indexOf("[");
		doc = doc.replace("[", "");
		head = doc.indexOf("]");
		doc = doc.replace("]", "");
	}
	const view = {
		state: EditorState.create({ doc, selection: EditorSelection.single(anchor, head) }),
		dispatch(spec: TransactionSpec | ReturnType<EditorState["update"]>) {
			const tr = "startState" in spec ? spec : view.state.update(spec);
			view.state = tr.state;
		},
	};
	return view as unknown as EditorView;
}

function show(view: EditorView): string {
	const { doc, selection } = view.state;
	const { anchor, head } = selection.main;
	const text = doc.toString();
	if (anchor === head) return text.slice(0, head) + "|" + text.slice(head);
	const [from, to] = [Math.min(anchor, head), Math.max(anchor, head)];
	return text.slice(0, from) + "[" + text.slice(from, to) + "]" + text.slice(to);
}

let failures = 0;
let passes = 0;
function check(name: string, input: string, run: (view: EditorView) => void, expected: string): void {
	const view = makeView(input);
	run(view);
	const actual = show(view);
	if (actual === expected) {
		passes++;
	} else {
		failures++;
		console.error(`FAIL ${name}\n  expected: ${JSON.stringify(expected)}\n  actual:   ${JSON.stringify(actual)}`);
	}
}

const opts = { calloutType: "note" };
const into = (type: BlockTypeId) => (v: EditorView) => turnInto(v, type, opts);

// Turn into
check("text to h1", "Hel|lo", into("h1"), "# Hel|lo");
check("h2 to text", "## Hel|lo", into("text"), "Hel|lo");
check("bullet to todo", "- ta|sk", into("todo"), "- [ ] ta|sk");
check("todo to numbered", "- [x] ta|sk", into("numbered"), "1. ta|sk");
check("keeps list indent", "\t- ch|ild", into("todo"), "\t- [ ] ch|ild");
check("multi-line to numbered", "[a\nb\nc]", into("numbered"), "1. [a\n2. b\n3. c]");
check("empty line to code", "|", into("code"), "```\n|\n```");
check("code to text", "```js\nconst a|=1;\n```", into("text"), "const a|=1;");
check("text to callout", "No|te", into("callout"), "> [!note]\n> No|te");
check("empty line to callout", "|", into("callout"), "> [!note]\n> |");
check("text to toggle", "Sum|mary", into("toggle"), "> [!note]- Sum|mary");
check("callout header to text unwraps it", "> [!tip] Ti|tle\n> body", into("text"), "Ti|tle\nbody");
check("callout body line to text stays inside", "> [!tip] Title\n> - bo|dy", into("text"), "> [!tip] Title\n> bo|dy");
check("callout header to quote", "> [!tip] Ti|tle\n> body", into("quote"), "> Ti|tle\n> body");
check("callout body line stays in callout", "> [!note]\n> it|em\n> other", into("todo"), "> [!note]\n> - [ ] it|em\n> other");
check("quote to bullet", "> a|\n> b", into("bullet"), "- a|\n- b");
check("h1 to h1 is unchanged", "# Ti|tle", into("h1"), "# Ti|tle");
check("does not treat #tag as heading", "#ta|g", into("h2"), "## #ta|g");

// Insert line
check("line below plain", "Hel|lo\nnext", (v) => insertLine(v, true), "Hello\n|\nnext");
check("line below bullet", "- a|b", (v) => insertLine(v, true), "- ab\n- |");
check("line below todo", "- [x] d|one", (v) => insertLine(v, true), "- [x] done\n- [ ] |");
check("line below numbered", "3. th|ree", (v) => insertLine(v, true), "3. three\n4. |");
check("line below list skips children", "- pa|rent\n  - child\n- next", (v) => insertLine(v, true), "- parent\n  - child\n- |\n- next");
check("line below in quote", "> quo|te", (v) => insertLine(v, true), "> quote\n> |");
check("line below heading", "# Ti|tle", (v) => insertLine(v, true), "# Title\n|");
check("line above bullet", "- a\n- b|", (v) => insertLine(v, false), "- a\n- |\n- b");

// Duplicate
check("duplicate line", "a|b\nc", duplicateBlock, "ab\na|b\nc");
check("duplicate list item with children", "- p|\n  - c\n- n", duplicateBlock, "- p\n  - c\n- p|\n  - c\n- n");
check("duplicate code block", "```\nx|\n```", duplicateBlock, "```\nx\n```\n```\nx|\n```");

// Move
check("move line up", "a\nb|", (v) => moveBlock(v, "up"), "b|\na");
check("move line down", "a|\nb", (v) => moveBlock(v, "down"), "b\na|");
check("move at top is a no-op", "a|\nb", (v) => moveBlock(v, "up"), "a|\nb");
check("move list item with children down", "- a|\n  - a1\n- b", (v) => moveBlock(v, "down"), "- b\n- a|\n  - a1");
check("move list item over sibling with children", "- a\n  - a1\n- b|", (v) => moveBlock(v, "up"), "- b|\n- a\n  - a1");
check("move over code block", "```\ncode\n```\nte|xt", (v) => moveBlock(v, "up"), "te|xt\n```\ncode\n```");

// Inline formatting
check("underline selection", "a [word] b", (v) => toggleWrap(v, "<u>", "</u>"), "a <u>[word]</u> b");
check("remove underline around selection", "a <u>[word]</u> b", (v) => toggleWrap(v, "<u>", "</u>"), "a [word] b");
check("underline word at cursor", "a wo|rd b", (v) => toggleWrap(v, "<u>", "</u>"), "a <u>wo|rd</u> b");
check("remove underline at cursor", "a <u>wo|rd</u> b", (v) => toggleWrap(v, "<u>", "</u>"), "a wo|rd b");
check("underline with no word", "a | b", (v) => toggleWrap(v, "<u>", "</u>"), "a <u>|</u> b");
check("highlight selection incl. markers", "[==x==]", (v) => toggleWrap(v, "==", "=="), "[x]");
check("Turkish word", "çiçek ağa|cı", (v) => toggleWrap(v, "==", "=="), "çiçek ==ağa|cı==");

// Slash menu line preparation
check("slash on empty line keeps the line", "|", (v) => { prepareBlockLine(v); turnInto(v, "h2", opts); }, "## |");
check("slash after text opens a new block", "Hello|", (v) => { prepareBlockLine(v); turnInto(v, "todo", opts); }, "Hello\n- [ ] |");
check("slash on empty bullet changes it", "- |", (v) => { prepareBlockLine(v); turnInto(v, "todo", opts); }, "- [ ] |");
check("slash inside callout stays inside", "> [!note]\n> text|", (v) => { prepareBlockLine(v); turnInto(v, "bullet", opts); }, "> [!note]\n> text\n> - |");


// Block type detection
function detect(doc: string, line: number): string {
	return detectBlockType(Text.of(doc.split("\n")), line);
}
function expectEqual(name: string, actual: unknown, expected: unknown): void {
	if (JSON.stringify(actual) === JSON.stringify(expected)) passes++;
	else {
		failures++;
		console.error(`FAIL ${name}\n  expected: ${JSON.stringify(expected)}\n  actual:   ${JSON.stringify(actual)}`);
	}
}
expectEqual("detect text", detect("hello", 1), "text");
expectEqual("detect h2", detect("## hi", 1), "h2");
expectEqual("detect h6 as h4", detect("###### hi", 1), "h4");
expectEqual("detect todo", detect("  - [x] done", 1), "todo");
expectEqual("detect bullet", detect("* item", 1), "bullet");
expectEqual("detect numbered", detect("12) item", 1), "numbered");
expectEqual("detect quote", detect("> a\n> b", 2), "quote");
expectEqual("detect callout", detect("> [!tip] T\n> b", 1), "callout");
expectEqual("detect toggle", detect("> [!tip]- T\n> b", 1), "toggle");
expectEqual("detect callout body", detect("> [!tip] T\n> - b", 2), "bullet");
expectEqual("detect code", detect("```\nx\n```", 2), "code");
expectEqual("handle block for list", handleBlockAt(Text.of(["- a", "  - b", "- c"]), 1), { start: 1, end: 2 });
expectEqual("handle block for blank", handleBlockAt(Text.of(["a", "", "b"]), 2), null);

check("move table as one block", "a|\n| x |\n| - |", (v) => moveBlock(v, "down"), "| x |\n| - |\na|");

// Delete
check("delete line", "a\nb|\nc", deleteBlock, "a\n|c");
check("delete last line", "a\nb|", deleteBlock, "a|");
check("delete list item with children", "- a|\n  - a1\n- b", deleteBlock, "|- b");
check("delete only line", "a|", deleteBlock, "|");

// Drag and drop
const drop = (start: number, end: number, before: number) => (v: EditorView) => moveLinesTo(v, { start, end }, before);
check("drop line at top", "a\nb\nc|", drop(3, 3, 1), "c|\na\nb");
check("drop line at end", "a|\nb\nc", drop(1, 1, 4), "b\nc\na|");
check("drop block in middle", "- a|\n  - a1\nb\nc", drop(1, 2, 4), "b\n- a|\n  - a1\nc");
check("drop onto itself is a no-op", "a|\nb", drop(1, 1, 2), "a|\nb");
check("drop last line up", "a\nb\nc|", drop(3, 3, 2), "a\nc|\nb");

// "+" handle
check("plus below opens slash", "a|\nb", (v) => insertBlockWithMenu(v, 1, false), "a\n/|\nb");
check("plus below list skips children", "- a|\n  - c", (v) => insertBlockWithMenu(v, 1, false), "- a\n  - c\n/|");
check("plus above", "a\nb|", (v) => insertBlockWithMenu(v, 2, true), "a\n/|\nb");
check("plus on an empty line opens the menu there", "a\n|\nb", (v) => insertBlockWithMenu(v, 2, false), "a\n/|\nb");

// Text color
const red = (v: EditorView) => setTextColor(v, "--color-red");
check("color selection", "a [word] b", red, 'a <span style="color: var(--color-red)">[word]</span> b');
check("color word at cursor", "a wo|rd b", red, 'a <span style="color: var(--color-red)">[word]</span> b');
check("recolor colored text", 'a <span style="color: var(--color-blue)">[word]</span> b', red, 'a <span style="color: var(--color-red)">[word]</span> b');
check("recolor when span is selected", 'a [<span style="color: var(--color-blue)">word</span>] b', red, 'a <span style="color: var(--color-red)">[word]</span> b');
check("remove color", 'a <span style="color: var(--color-blue)">[word]</span> b', (v) => setTextColor(v, null), "a [word] b");
check("color merges nested colors", 'x [a <span style="color: var(--color-blue)">b</span> c]', red, 'x <span style="color: var(--color-red)">[a b c]</span>');
check("color a block", "- [ ] ta|sk\n  - child", (v) => setBlockTextColor(v, { start: 1, end: 2 }, "--color-green"), '- [ ] <span style="color: var(--color-green)">ta|sk</span>\n  - <span style="color: var(--color-green)">child</span>');
check("color a callout keeps its header", "> [!note] Ti|tle\n> body", (v) => setBlockTextColor(v, { start: 1, end: 2 }, "--color-red"), '> [!note] <span style="color: var(--color-red)">Ti|tle</span>\n> <span style="color: var(--color-red)">body</span>');
check("block color skips code", "```\nco|de\n```", (v) => setBlockTextColor(v, { start: 1, end: 3 }, "--color-red"), "```\nco|de\n```");

// Highlights around HTML (Obsidian's live preview does not draw them)
const bg = (color: string) => `<span style="background-color: var(--highlight-background-${color})">`;
check("underline inside a colored highlight becomes a span", "a ==🟠[word]== b", (v) => toggleWrap(v, "<u>", "</u>"), `a ${bg("orange")}<u>[word]</u></span> b`);
check("text color inside a colored highlight becomes a span", "a ==🟢[word]== b", (v) => setTextColor(v, "--color-red"), `a ${bg("green")}<span style="color: var(--color-red)">[word]</span></span> b`);
check("plain highlight around HTML uses the default highlight color", "==<u>x</u>== a|", (v) => toggleWrap(v, "**", "**"), '<span style="background-color: var(--text-highlight-bg)"><u>x</u></span> **a|**');
check("highlight without HTML is kept", "==🟠word== a|", (v) => toggleWrap(v, "<u>", "</u>"), "==🟠word== <u>a|</u>");
check("background span recolors", `${bg("orange")}[word]</span>`, (v) => setBackgroundSpan(v, "blue"), `${bg("blue")}[word]</span>`);
check("background span removed", `x ${bg("orange")}<u>[word]</u></span>`, (v) => setBackgroundSpan(v, null), "x [<u>word</u>]");
expectEqual(
	"highlight fixes after Obsidian's own highlight",
	(() => {
		const v = makeView("==🟠<u>Saat 15.00'da</u>== kendi|");
		fixHighlightsInLines(v, 1, 1);
		return v.state.doc.toString();
	})(),
	`${bg("orange")}<u>Saat 15.00'da</u></span> kendi`,
);
expectEqual("detects a background span around the selection", hasBackgroundSpan(makeView(`${bg("red")}[x]</span>`).state), true);
expectEqual("no background span", hasBackgroundSpan(makeView("[x]").state), false);
expectEqual(
	"highlight inside a tag becomes a span around it",
	(() => {
		const v = makeView("- <u>==🟠Alpha==</u> first|");
		fixHighlightsInLines(v, 1, 1);
		return v.state.doc.toString();
	})(),
	`- ${bg("orange")}<u>Alpha</u></span> first`,
);
expectEqual("selection inside <u> touches HTML", selectionTouchesHtml(makeView("a <u>[word]</u> b").state), true);
expectEqual("selection with a tag touches HTML", selectionTouchesHtml(makeView("[a <u>word</u>] b").state), true);
expectEqual("plain selection does not touch HTML", selectionTouchesHtml(makeView("a [word] b").state), false);
check("background on underlined text uses a span", "a <u>[word]</u> b", (v) => setBackgroundSpan(v, "orange"), `a <u>${bg("orange")}[word]</span></u> b`);
expectEqual(
	"recoloring a broken highlight replaces it instead of nesting",
	(() => {
		const v = makeView("- ==🟠<u>[Saat]</u>== kendi");
		fixHighlightsInLines(v, 1, 1);
		if (hasBackgroundSpan(v.state)) setBackgroundSpan(v, "blue");
		return show(v);
	})(),
	`- ${bg("blue")}[<u>Saat</u>]</span> kendi`,
);

console.log(`${passes} passed, ${failures} failed`);
if (failures > 0) process.exit(1);
