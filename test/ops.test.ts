/**
 * Tests for the editor operations. They run without Obsidian: the operations
 * only need an editor state and a way to dispatch changes.
 * Run with `npm test`.
 */
import { EditorSelection, EditorState, type TransactionSpec } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { duplicateBlock, insertLine, moveBlock, prepareBlockLine, toggleWrap, turnInto } from "../src/ops";
import type { BlockTypeId } from "../src/blocks";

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

console.log(`${passes} passed, ${failures} failed`);
if (failures > 0) process.exit(1);
