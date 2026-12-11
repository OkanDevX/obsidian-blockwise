/**
 * Editor operations, written as CodeMirror 6 commands: each takes the editor
 * view, changes the document in a single transaction (one undo step) and
 * returns `true` when it handled the action.
 */

import { EditorSelection, type ChangeSpec, type EditorState, type Text, type TransactionSpec } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import {
	type BlockTypeId,
	blockAt,
	blocksInRange,
	continuationPrefix,
	fenceRoles,
	findContainer,
	findFence,
	findQuote,
	indentWidth,
	isBlank,
	isListLine,
	parseCalloutHeader,
	parseLine,
} from "./blocks";

export interface OpsOptions {
	/** Callout type used by "Callout" and "Toggle", for example `note`. */
	calloutType: string;
}

/* ------------------------------------------------------------------ */
/* Inline formatting                                                    */
/* ------------------------------------------------------------------ */

/**
 * Wraps the selection (or the word at the cursor) in `open`/`close`, or
 * removes the wrapping when it is already there.
 */
export function toggleWrap(view: EditorView, open: string, close: string): boolean {
	const { state } = view;
	const doc = state.doc;
	const around = (from: number, to: number) =>
		from >= open.length &&
		doc.sliceString(from - open.length, from) === open &&
		doc.sliceString(to, to + close.length) === close;

	const tr = state.changeByRange((range) => {
		if (range.empty) {
			if (around(range.from, range.to)) {
				return {
					changes: [
						{ from: range.from - open.length, to: range.from },
						{ from: range.to, to: range.to + close.length },
					],
					range: EditorSelection.cursor(range.from - open.length),
				};
			}
			const word = state.wordAt(range.head);
			if (word) {
				if (around(word.from, word.to)) {
					return {
						changes: [
							{ from: word.from - open.length, to: word.from },
							{ from: word.to, to: word.to + close.length },
						],
						range: EditorSelection.cursor(range.head - open.length),
					};
				}
				return {
					changes: [
						{ from: word.from, insert: open },
						{ from: word.to, insert: close },
					],
					range: EditorSelection.cursor(range.head + open.length),
				};
			}
			return {
				changes: { from: range.from, insert: open + close },
				range: EditorSelection.cursor(range.from + open.length),
			};
		}

		const text = doc.sliceString(range.from, range.to);
		if (text.length >= open.length + close.length && text.startsWith(open) && text.endsWith(close)) {
			return {
				changes: { from: range.from, to: range.to, insert: text.slice(open.length, text.length - close.length) },
				range: EditorSelection.range(range.from, range.to - open.length - close.length),
			};
		}
		if (around(range.from, range.to)) {
			return {
				changes: [
					{ from: range.from - open.length, to: range.from },
					{ from: range.to, to: range.to + close.length },
				],
				range: EditorSelection.range(range.from - open.length, range.to - open.length),
			};
		}
		return {
			changes: [
				{ from: range.from, insert: open },
				{ from: range.to, insert: close },
			],
			range: EditorSelection.range(range.from + open.length, range.to + open.length),
		};
	});

	dispatchWithHighlightFixes(view, [tr, { scrollIntoView: true, userEvent: "input" }]);
	return true;
}

/* ------------------------------------------------------------------ */
/* Turn into                                                            */
/* ------------------------------------------------------------------ */

interface SourceLine {
	lineNo: number;
	indent: string;
	content: string;
	/** Number of characters before `content` on the original line. */
	prefixLength: number;
	/** A line of code: kept exactly as it is. */
	code: boolean;
	/** Quote prefix kept in front of the line (lines inside a callout body). */
	quote: string;
}

interface OutputLine {
	prefix: string;
	content: string;
	/** Index of the source line it came from, for keeping the cursor in place. */
	source: number | null;
}

/** Selected lines, 1-based; a selection ending at a line start skips that line. */
function selectedLines(doc: Text, from: number, to: number): { fromLine: number; toLine: number } {
	const fromLine = doc.lineAt(from).number;
	let toLine = doc.lineAt(to).number;
	if (toLine > fromLine && to === doc.line(toLine).from) toLine--;
	return { fromLine, toLine };
}

function normalizeQuote(quote: string): string {
	return quote && !/[ \t]$/.test(quote) ? quote + " " : quote;
}

const LINE_LEVEL_TYPES: BlockTypeId[] = ["text", "h1", "h2", "h3", "h4", "bullet", "numbered", "todo"];

/** Reads lines as plain content: markers, quote prefixes and fences removed. */
function readSourceLines(doc: Text, start: number, end: number, keepQuote: boolean): SourceLine[] {
	const roles = fenceRoles(doc, start, end);
	const lines: SourceLine[] = [];
	for (let n = start; n <= end; n++) {
		const text = doc.line(n).text;
		const role = roles[n - start];
		if (role === "fence") continue;
		if (role === "code") {
			lines.push({ lineNo: n, indent: "", content: text, prefixLength: 0, code: true, quote: "" });
			continue;
		}
		const parsed = parseLine(text);
		if (parsed.quote && !keepQuote) {
			const header = parseCalloutHeader(parsed.indent + parsed.marker + parsed.content);
			if (header) {
				if (header.title) {
					lines.push({
						lineNo: n,
						indent: "",
						content: header.title,
						prefixLength: text.length - header.title.length,
						code: false,
						quote: "",
					});
				}
				continue;
			}
		}
		lines.push({
			lineNo: n,
			indent: parsed.indent,
			content: parsed.content,
			prefixLength: text.length - parsed.content.length,
			code: false,
			quote: keepQuote ? normalizeQuote(parsed.quote) : "",
		});
	}
	return lines;
}

function buildOutput(target: BlockTypeId, lines: SourceLine[], options: OpsOptions): OutputLine[] {
	const multi = lines.length > 1;
	const out: OutputLine[] = [];
	const plain = (l: SourceLine) => (l.code ? "" : l.indent);
	const calloutType = options.calloutType.trim() || "note";

	switch (target) {
		case "text":
			lines.forEach((l, i) => out.push({ prefix: plain(l), content: l.content, source: i }));
			break;
		case "h1":
		case "h2":
		case "h3":
		case "h4": {
			const hashes = "#".repeat(Number(target.slice(1)));
			lines.forEach((l, i) => {
				const blank = multi && isBlank(l.content);
				out.push({ prefix: blank ? "" : `${hashes} `, content: blank ? "" : l.content.trimStart(), source: i });
			});
			break;
		}
		case "bullet":
		case "todo":
		case "numbered": {
			const counters = new Map<string, number>();
			lines.forEach((l, i) => {
				if (multi && isBlank(l.content)) {
					out.push({ prefix: "", content: "", source: i });
					return;
				}
				let marker = target === "bullet" ? "- " : "- [ ] ";
				if (target === "numbered") {
					const n = (counters.get(plain(l)) ?? 0) + 1;
					counters.set(plain(l), n);
					marker = `${n}. `;
				}
				out.push({ prefix: plain(l) + marker, content: l.content, source: i });
			});
			break;
		}
		case "quote":
			lines.forEach((l, i) => out.push(quoted(l, i)));
			break;
		case "callout":
			out.push({ prefix: `> [!${calloutType}]`, content: "", source: null });
			lines.forEach((l, i) => out.push(quoted(l, i)));
			break;
		case "toggle": {
			const [first, ...rest] = lines;
			out.push({ prefix: `> [!${calloutType}]- `, content: first ? first.content.trim() : "", source: first ? 0 : null });
			rest.forEach((l, i) => out.push(quoted(l, i + 1)));
			break;
		}
		case "code":
			out.push({ prefix: "```", content: "", source: null });
			lines.forEach((l, i) => out.push({ prefix: plain(l), content: l.content, source: i }));
			out.push({ prefix: "```", content: "", source: null });
			break;
	}
	if (LINE_LEVEL_TYPES.includes(target)) {
		for (const l of out) if (l.source !== null) l.prefix = lines[l.source].quote + l.prefix;
	}
	return out;

	function quoted(l: SourceLine, i: number): OutputLine {
		if (multi && isBlank(l.content)) return { prefix: ">", content: "", source: i };
		return { prefix: "> " + plain(l), content: l.content, source: i };
	}
}

/** True for a line inside a callout, below its `> [!type]` line. */
export function inCalloutBody(doc: Text, lineNo: number): boolean {
	if (findFence(doc, lineNo)) return false;
	const quote = findQuote(doc, lineNo);
	if (!quote || quote.start === lineNo) return false;
	return parseCalloutHeader(parseLine(doc.line(quote.start).text).content) !== null;
}

/**
 * Changes the selected blocks to another type, for example a paragraph into a
 * heading or a to-do list into a callout. The text is kept; only the Markdown
 * around it changes.
 */
export function turnInto(view: EditorView, target: BlockTypeId, options: OpsOptions): boolean {
	const { state } = view;
	const doc = state.doc;
	const sel = state.selection.main;
	const { fromLine, toLine } = selectedLines(doc, sel.from, sel.to);

	// Lines in a callout's body change on their own, keeping the callout around
	// them. A callout's first line, a quote or a code block changes as a whole.
	const keepQuote = LINE_LEVEL_TYPES.includes(target) && inCalloutBody(doc, fromLine) && inCalloutBody(doc, toLine);
	let start = fromLine;
	let end = toLine;
	if (!keepQuote) {
		for (const n of [fromLine, toLine]) {
			const container = findContainer(doc, n);
			if (container) {
				start = Math.min(start, container.start);
				end = Math.max(end, container.end);
			}
		}
	}

	let lines = readSourceLines(doc, start, end, keepQuote);
	if (lines.length === 0) {
		lines = [{ lineNo: start, indent: "", content: "", prefixLength: doc.line(start).length, code: false, quote: "" }];
	}
	const output = buildOutput(target, lines, options);

	const from = doc.line(start).from;
	const to = doc.line(end).to;
	const insert = output.map((l) => l.prefix + l.content).join("\n");

	// Keep the cursor on the same character of the text it was on.
	const lineStarts: number[] = [];
	let offset = from;
	for (const l of output) {
		lineStarts.push(offset);
		offset += l.prefix.length + l.content.length + 1;
	}
	const mapPos = (pos: number): number => {
		const lineNo = doc.lineAt(pos).number;
		let index = lines.findIndex((l) => l.lineNo === lineNo);
		if (index < 0) index = lines.findIndex((l) => l.lineNo > lineNo);
		if (index < 0) index = lines.length - 1;
		let o = output.findIndex((l) => l.source === index);
		if (o < 0) o = output.findIndex((l) => l.source !== null);
		if (o < 0) return from + insert.length;
		const source = lines[index];
		const column = source.lineNo === lineNo ? pos - doc.line(lineNo).from - source.prefixLength : source.content.length;
		const contentLength = output[o].content.length;
		return lineStarts[o] + output[o].prefix.length + Math.max(0, Math.min(column, contentLength));
	};

	view.dispatch({
		changes: { from, to, insert },
		selection: EditorSelection.range(mapPos(sel.anchor), mapPos(sel.head)),
		scrollIntoView: true,
		userEvent: "input",
	});
	return true;
}

/* ------------------------------------------------------------------ */
/* Inserting, duplicating and moving blocks                            */
/* ------------------------------------------------------------------ */

/**
 * Opens a new line below (or above) the current one without splitting it.
 * Lists, to-dos and quotes continue with the same marker.
 */
export function insertLine(view: EditorView, below: boolean): boolean {
	const { state } = view;
	const doc = state.doc;
	const line = doc.lineAt(state.selection.main.head);
	const fence = findFence(doc, line.number);

	let prefix: string;
	if (fence) {
		const inside = below ? line.number < fence.end : line.number > fence.start;
		prefix = inside ? (/^[ \t]*/.exec(line.text)?.[0] ?? "") : "";
	} else {
		prefix = continuationPrefix(line.text, below ? 1 : 0);
	}

	if (below) {
		// A list item's new sibling goes after its nested children.
		const anchorLine = !fence && isListLine(line.text) ? doc.line(blockAt(doc, line.number).end) : line;
		const at = anchorLine.to;
		view.dispatch({
			changes: { from: at, insert: "\n" + prefix },
			selection: EditorSelection.cursor(at + 1 + prefix.length),
			scrollIntoView: true,
			userEvent: "input",
		});
	} else {
		view.dispatch({
			changes: { from: line.from, insert: prefix + "\n" },
			selection: EditorSelection.cursor(line.from + prefix.length),
			scrollIntoView: true,
			userEvent: "input",
		});
	}
	return true;
}

/** Duplicates the selected blocks (list items with their children) below. */
export function duplicateBlock(view: EditorView): boolean {
	const { state } = view;
	const doc = state.doc;
	const sel = state.selection.main;
	const { fromLine, toLine } = selectedLines(doc, sel.from, sel.to);
	const range = blocksInRange(doc, fromLine, toLine);
	const from = doc.line(range.start).from;
	const to = doc.line(range.end).to;
	const text = doc.sliceString(from, to);
	const shift = text.length + 1;
	view.dispatch({
		changes: { from: to, insert: "\n" + text },
		selection: EditorSelection.range(sel.anchor + shift, sel.head + shift),
		scrollIntoView: true,
		userEvent: "input",
	});
	return true;
}

/**
 * Moves the selected blocks past the block above or below. List items move
 * with their nested children; code blocks and callouts move as one piece.
 */
export function moveBlock(view: EditorView, direction: "up" | "down"): boolean {
	const { state } = view;
	const doc = state.doc;
	const sel = state.selection.main;
	const { fromLine, toLine } = selectedLines(doc, sel.from, sel.to);
	const range = blocksInRange(doc, fromLine, toLine);

	let neighborStart: number;
	let neighborEnd: number;
	if (direction === "up") {
		if (range.start === 1) return true;
		let p = range.start - 1;
		const width = indentWidth(doc.line(range.start).text);
		while (p > 1 && !isBlank(doc.line(p).text) && indentWidth(doc.line(p).text) > width) p--;
		const container = findContainer(doc, p);
		neighborStart = container ? container.start : p;
		neighborEnd = range.start - 1;
	} else {
		if (range.end === doc.lines) return true;
		const next = blockAt(doc, range.end + 1);
		neighborStart = next.start;
		neighborEnd = next.end;
	}

	const block = doc.sliceString(doc.line(range.start).from, doc.line(range.end).to);
	const neighbor = doc.sliceString(doc.line(neighborStart).from, doc.line(neighborEnd).to);
	const up = direction === "up";
	const from = doc.line(up ? neighborStart : range.start).from;
	const to = doc.line(up ? range.end : neighborEnd).to;
	const shift = up ? -(neighbor.length + 1) : neighbor.length + 1;

	view.dispatch({
		changes: { from, to, insert: up ? block + "\n" + neighbor : neighbor + "\n" + block },
		selection: EditorSelection.range(sel.anchor + shift, sel.head + shift),
		scrollIntoView: true,
		userEvent: "move.line",
	});
	return true;
}

/* ------------------------------------------------------------------ */
/* Inserting new blocks (slash menu)                                    */
/* ------------------------------------------------------------------ */

export interface SnippetOptions {
	/** Needs an empty line above it, like a table or a divider. */
	blankLineBefore?: boolean;
	/** Adds an empty line after the snippet and puts the cursor there. */
	lineAfter?: boolean;
	/** Where the cursor goes, relative to the start of the snippet. */
	cursor?: number;
	/** Length of text to select from `cursor`. */
	selectLength?: number;
}

/**
 * Inserts a multi-line block. It replaces the current line when that is
 * empty, or goes below the current block otherwise.
 */
export function insertSnippet(view: EditorView, snippet: string, options: SnippetOptions = {}): boolean {
	const { state } = view;
	const doc = state.doc;
	const line = doc.lineAt(state.selection.main.head);
	const replaceLine = isBlank(line.text);

	let from: number;
	let to: number;
	let before = "";
	if (replaceLine) {
		from = line.from;
		to = line.to;
		if (options.blankLineBefore && line.number > 1 && !isBlank(doc.line(line.number - 1).text)) before = "\n";
	} else {
		const block = blockAt(doc, line.number);
		from = to = doc.line(block.end).to;
		before = options.blankLineBefore ? "\n\n" : "\n";
	}

	const after = options.lineAfter ? "\n" : "";
	const insert = before + snippet + after;
	const snippetStart = from + before.length;
	let anchor: number;
	let head: number;
	if (options.cursor !== undefined) {
		anchor = snippetStart + options.cursor;
		head = anchor + (options.selectLength ?? 0);
	} else {
		anchor = head = from + insert.length;
	}

	view.dispatch({
		changes: { from, to, insert },
		selection: EditorSelection.range(anchor, head),
		scrollIntoView: true,
		userEvent: "input",
	});
	return true;
}

/** Inserts inline text at the cursor, then moves the cursor by `cursorOffset` from its end. */
export function insertInline(view: EditorView, text: string, cursorOffset = 0): boolean {
	const { state } = view;
	const tr = state.changeByRange((range) => ({
		changes: { from: range.from, to: range.to, insert: text } as ChangeSpec,
		range: EditorSelection.cursor(range.from + text.length + cursorOffset),
	}));
	view.dispatch(state.update(tr, { scrollIntoView: true, userEvent: "input" }));
	return true;
}

/** True for any line of a callout, its `> [!type]` line included. */
function inCallout(doc: Text, lineNo: number): boolean {
	if (findFence(doc, lineNo)) return false;
	const quote = findQuote(doc, lineNo);
	return quote !== null && parseCalloutHeader(parseLine(doc.line(quote.start).text).content) !== null;
}

/**
 * Gets the line ready for a block chosen in the slash menu. An empty line is
 * used as it is, like in Notion; a line with text keeps its text and a new
 * line opens below it: inside the callout when the cursor is in one,
 * otherwise after the current block.
 */
export function prepareBlockLine(view: EditorView): void {
	const { state } = view;
	const doc = state.doc;
	const line = doc.lineAt(state.selection.main.head);
	const parsed = parseLine(line.text);
	if (isBlank(parsed.content)) return;

	let at: number;
	let insert: string;
	if (inCallout(doc, line.number)) {
		at = line.to;
		insert = "\n" + normalizeQuote(parsed.quote);
	} else {
		at = doc.line(blockAt(doc, line.number).end).to;
		insert = "\n";
	}
	view.dispatch({
		changes: { from: at, insert },
		selection: EditorSelection.cursor(at + insert.length),
		userEvent: "input",
	});
}

/* ------------------------------------------------------------------ */
/* Block menu and drag and drop                                         */
/* ------------------------------------------------------------------ */

/** Text change that removes whole lines `range`, with the line break next to them. */
function removeLines(doc: Text, range: { start: number; end: number }): { from: number; to: number } {
	if (range.end < doc.lines) return { from: doc.line(range.start).from, to: doc.line(range.end + 1).from };
	if (range.start > 1) return { from: doc.line(range.start - 1).to, to: doc.line(range.end).to };
	return { from: 0, to: doc.length };
}

/** Deletes the selected blocks (list items with their nested items). */
export function deleteBlock(view: EditorView): boolean {
	const { state } = view;
	const doc = state.doc;
	const sel = state.selection.main;
	const { fromLine, toLine } = selectedLines(doc, sel.from, sel.to);
	const range = blocksInRange(doc, fromLine, toLine);
	const { from, to } = removeLines(doc, range);
	const changes = state.changes({ from, to });
	view.dispatch({
		changes,
		selection: EditorSelection.cursor(Math.min(changes.mapPos(from, 1), changes.newLength)),
		scrollIntoView: true,
		userEvent: "delete",
	});
	return true;
}

/**
 * Moves lines `source` so they start at line `before` (1 to `doc.lines + 1`,
 * counted in the document as it is now). Used by drag and drop.
 */
export function moveLinesTo(view: EditorView, source: { start: number; end: number }, before: number): boolean {
	const { state } = view;
	const doc = state.doc;
	if (before >= source.start && before <= source.end + 1) return false;
	if (source.start === 1 && source.end === doc.lines) return false;

	const text = doc.sliceString(doc.line(source.start).from, doc.line(source.end).to);
	const removal = removeLines(doc, source);
	const atEnd = before > doc.lines;
	const insertAt = atEnd ? doc.length : doc.line(before).from;
	const insert = atEnd ? "\n" + text : text + "\n";
	const changes = state.changes([{ from: insertAt, insert }, removal]);
	const start = changes.mapPos(insertAt, -1) + (atEnd ? 1 : 0);
	view.dispatch({
		changes,
		selection: EditorSelection.cursor(start + doc.line(source.start).length),
		scrollIntoView: true,
		userEvent: "move.drop",
	});
	return true;
}

/** Puts the cursor at the end of line `lineNo`, so block commands act on that block. */
export function selectLine(view: EditorView, lineNo: number): void {
	const line = view.state.doc.line(lineNo);
	view.dispatch({ selection: EditorSelection.cursor(line.to) });
}

/**
 * Opens an empty line below (or above) the block that starts at `lineNo` and
 * types `/` there, which opens the slash menu.
 */
export function insertBlockWithMenu(view: EditorView, lineNo: number, above: boolean): boolean {
	const doc = view.state.doc;
	let at: number;
	let insert: string;
	let cursor: number;
	const line = doc.line(lineNo);
	if (isBlank(line.text)) {
		// An empty line is already a place for a new block.
		at = line.to;
		insert = "/";
		cursor = at + 1;
	} else if (above) {
		at = doc.line(lineNo).from;
		insert = "/\n";
		cursor = at + 1;
	} else {
		const block = blockAt(doc, lineNo);
		at = doc.line(block.end).to;
		insert = "\n/";
		cursor = at + 2;
	}
	view.dispatch({
		changes: { from: at, insert },
		selection: EditorSelection.cursor(cursor),
		scrollIntoView: true,
		userEvent: "input.type",
	});
	return true;
}

/* ------------------------------------------------------------------ */
/* Text and background color                                            */
/* ------------------------------------------------------------------ */

const CLOSE = "</span>";

/** A `<span style="…">` sets one CSS property to a CSS variable. */
type StyleProperty = "color" | "background-color";

function spanPatterns(property: StyleProperty) {
	const open = `<span style="${property}: ?var\\(--[a-z0-9-]+\\)">`;
	return {
		opening: new RegExp(open),
		openAtEnd: new RegExp(open + "$"),
		whole: new RegExp("^" + open + "([\\s\\S]*)</span>$"),
		any: new RegExp(open + "([\\s\\S]*?)</span>", "g"),
	};
}

const PATTERNS: Record<StyleProperty, ReturnType<typeof spanPatterns>> = {
	color: spanPatterns("color"),
	"background-color": spanPatterns("background-color"),
};

/**
 * Change that sets `property` of the text from `from` to `to` to the CSS
 * variable `cssVar` (for example `--color-red`), or removes it when `cssVar`
 * is null. A span for the same property around or inside the text is replaced.
 */
function styleChange(doc: Text, from: number, to: number, property: StyleProperty, cssVar: string | null) {
	const patterns = PATTERNS[property];
	const around = enclosingSpan(doc, from, to, property);
	if (around) ({ from, to } = around);
	const text = doc.sliceString(from, to);
	const inner = (patterns.whole.exec(text)?.[1] ?? text).replace(patterns.any, "$1");
	const open = cssVar ? `<span style="${property}: var(${cssVar})">` : "";
	const close = cssVar ? CLOSE : "";
	// Plain text: insert the tags around it, so a cursor inside stays where it is.
	const changes: ChangeSpec =
		inner === text
			? [
					{ from, insert: open },
					{ from: to, insert: close },
				]
			: { from, to, insert: open + inner + close };
	return { from, changes, innerOffset: open.length, innerLength: inner.length };
}

/** Sets a style on the selection (or the word at the cursor), keeping the text selected. */
function setStyle(view: EditorView, property: StyleProperty, cssVar: string | null): boolean {
	const { state } = view;
	const tr = state.changeByRange((range) => {
		let { from, to } = range;
		if (range.empty) {
			const word = state.wordAt(range.head);
			if (!word) return { range };
			({ from, to } = word);
		}
		const change = styleChange(state.doc, from, to, property, cssVar);
		const start = change.from + change.innerOffset;
		return { changes: change.changes, range: EditorSelection.range(start, start + change.innerLength) };
	});
	dispatchWithHighlightFixes(view, [tr, { scrollIntoView: true, userEvent: "input" }]);
	return true;
}

/** Colors the selection (or the word at the cursor), keeping the text selected. */
export function setTextColor(view: EditorView, cssVar: string | null): boolean {
	return setStyle(view, "color", cssVar);
}

/**
 * Gives the selection a background with a span, using Obsidian's highlight
 * color variables. Used where Obsidian's own `==🔴text==` highlight would not
 * show (see `highlightFixes`). `color` is a highlight color name, or null to
 * remove the background.
 */
export function setBackgroundSpan(view: EditorView, color: string | null): boolean {
	return setStyle(view, "background-color", color === null ? null : highlightVariable(color));
}

/** True when the selection (or the word at the cursor) has a background span around or inside it. */
export function hasBackgroundSpan(state: EditorState): boolean {
	const range = state.selection.main;
	const word = range.empty ? state.wordAt(range.head) : null;
	const from = word ? word.from : range.from;
	const to = word ? word.to : range.to;
	if (enclosingSpan(state.doc, from, to, "background-color")) return true;
	return PATTERNS["background-color"].opening.test(state.doc.sliceString(from, to));
}

/** An HTML tag at the end of the text before a selection, such as `<u>`. */
const TAG_AT_END = /<([a-zA-Z]+)(?:\s[^<>]*)?>$/;

/**
 * The span for `property` around the text from `from` to `to`, looking
 * through other tags in between: the span in `<span …><u>text</u></span>` is
 * found from `text`. Returns the span's own range, tags included.
 */
function enclosingSpan(doc: Text, from: number, to: number, property: StyleProperty): { from: number; to: number } | null {
	const patterns = PATTERNS[property];
	for (let depth = 0; depth < 4; depth++) {
		const before = doc.sliceString(Math.max(0, from - 100), from);
		const opening = patterns.openAtEnd.exec(before);
		if (opening && doc.sliceString(to, to + CLOSE.length) === CLOSE) return { from: from - opening[0].length, to: to + CLOSE.length };
		const tag = TAG_AT_END.exec(before);
		const closing = tag ? `</${tag[1]}>` : "";
		if (!tag || doc.sliceString(to, to + closing.length) !== closing) return null;
		from -= tag[0].length;
		to += closing.length;
	}
	return null;
}

/** Text of each line of a block, without list, heading or quote markers. Code is left out. */
export function blockContentRanges(doc: Text, range: { start: number; end: number }): { from: number; to: number }[] {
	const roles = fenceRoles(doc, range.start, range.end);
	const result: { from: number; to: number }[] = [];
	for (let n = range.start; n <= range.end; n++) {
		if (roles[n - range.start] !== null) continue;
		const line = doc.line(n);
		const parsed = parseLine(line.text);
		let content = parsed.content;
		if (parsed.quote) {
			const header = parseCalloutHeader(parsed.indent + parsed.marker + parsed.content);
			if (header) content = header.title;
		}
		if (/^\|/.test(line.text.trim()) || isBlank(content)) continue;
		result.push({ from: line.to - content.length, to: line.to });
	}
	return result;
}

/** Colors the text of every line of a block. */
export function setBlockTextColor(view: EditorView, range: { start: number; end: number }, cssVar: string | null): boolean {
	const { state } = view;
	const changes = blockContentRanges(state.doc, range).map((r) => styleChange(state.doc, r.from, r.to, "color", cssVar).changes);
	if (changes.length === 0) return false;
	dispatchWithHighlightFixes(view, [{ changes, userEvent: "input" }]);
	return true;
}

/* ------------------------------------------------------------------ */
/* Highlights that contain HTML                                         */
/* ------------------------------------------------------------------ */

/** Obsidian's highlight color emojis (circles and squares both work). */
const HIGHLIGHT_EMOJI: Record<string, string> = {
	"🔴": "red",
	"🟥": "red",
	"🟠": "orange",
	"🟧": "orange",
	"🟡": "yellow",
	"🟨": "yellow",
	"🟢": "green",
	"🟩": "green",
	"🔵": "blue",
	"🟦": "blue",
	"🟣": "purple",
	"🟪": "purple",
};

/** A highlight, with or without a color emoji, whose text contains an HTML tag. */
const HTML_HIGHLIGHT = /==(🔴|🟥|🟠|🟧|🟡|🟨|🟢|🟩|🔵|🟦|🟣|🟪)?([^=\n]*?<\/?[a-zA-Z][^>\n]*>[^=\n]*?)==/gu;

/** CSS variable Obsidian uses for a highlight color; the default highlight when `color` is null. */
export function highlightVariable(color: string | null): string {
	return color ? `--highlight-background-${color}` : "--text-highlight-bg";
}

/**
 * Obsidian's live preview does not draw a highlight around HTML such as
 * `<u>` or a colored `<span>`: `==🟠<u>text</u>==` shows no background at
 * all. Such highlights become a span with the same theme color, which shows
 * in live preview and reading view alike. Returns the changes for the lines
 * `lineNumbers`. Only the markers change, so selections inside stay put.
 */
export function highlightFixes(doc: Text, lineNumbers: Iterable<number>): ChangeSpec[] {
	const changes: ChangeSpec[] = [];
	for (const n of new Set(lineNumbers)) {
		if (n < 1 || n > doc.lines) continue;
		const line = doc.line(n);
		for (const match of line.text.matchAll(HTML_HIGHLIGHT)) {
			const start = line.from + (match.index ?? 0);
			const end = start + match[0].length;
			const emoji = match[1];
			const color = emoji ? (HIGHLIGHT_EMOJI[emoji] ?? null) : null;
			changes.push(
				{ from: start, to: start + 2 + (emoji?.length ?? 0), insert: `<span style="background-color: var(${highlightVariable(color)})">` },
				{ from: end - 2, to: end, insert: CLOSE },
			);
		}
		// The other way round, a highlight inside a tag: <u>==🟠text==</u>.
		for (const match of line.text.matchAll(HIGHLIGHT_IN_TAG)) {
			const start = line.from + (match.index ?? 0);
			const end = start + match[0].length;
			const openTag = match[1];
			const emoji = match[3];
			const closeTag = match[4];
			const color = emoji ? (HIGHLIGHT_EMOJI[emoji] ?? null) : null;
			const markerStart = start + openTag.length;
			changes.push(
				{ from: start, insert: `<span style="background-color: var(${highlightVariable(color)})">` },
				{ from: markerStart, to: markerStart + 2 + (emoji?.length ?? 0) },
				{ from: end - closeTag.length - 2, to: end - closeTag.length },
				{ from: end, insert: CLOSE },
			);
		}
	}
	return changes;
}

/** A highlight that fills a whole tag: `<u>==🟠text==</u>`. */
const HIGHLIGHT_IN_TAG = /(<([a-zA-Z]+)(?:\s[^<>\n]*)?>)==(🔴|🟥|🟠|🟧|🟡|🟨|🟢|🟩|🔵|🟦|🟣|🟪)?[^=\n<>]*?==(<\/\2>)/gu;

/**
 * True when the selection (or the word at the cursor) is inside an HTML tag
 * or contains one. Obsidian's highlight would not show there, so Blockwise
 * gives such text a background span instead.
 */
export function selectionTouchesHtml(state: EditorState): boolean {
	const range = state.selection.main;
	const word = range.empty ? state.wordAt(range.head) : null;
	const from = word ? word.from : range.from;
	const to = word ? word.to : range.to;
	const doc = state.doc;
	if (/<\/?[a-zA-Z][^>]*>/.test(doc.sliceString(from, to))) return true;
	return TAG_AT_END.test(doc.sliceString(Math.max(0, from - 100), from)) && /^<\/[a-zA-Z]+>/.test(doc.sliceString(to, to + 20));
}

/** Applies `highlightFixes` to lines `fromLine` to `toLine`, after changes made by Obsidian itself. */
export function fixHighlightsInLines(view: EditorView, fromLine: number, toLine: number): void {
	const lines: number[] = [];
	for (let n = fromLine; n <= toLine; n++) lines.push(n);
	const changes = highlightFixes(view.state.doc, lines);
	if (changes.length > 0) view.dispatch({ changes, userEvent: "input" });
}

/** Dispatches `specs` as one transaction, together with `highlightFixes` for the lines they changed. */
function dispatchWithHighlightFixes(view: EditorView, specs: TransactionSpec[]): void {
	const first = view.state.update(...specs);
	const doc = first.state.doc;
	const lines: number[] = [];
	first.changes.iterChangedRanges((_fromA, _toA, fromB, toB) => {
		for (let n = doc.lineAt(fromB).number; n <= doc.lineAt(toB).number; n++) lines.push(n);
	});
	const fixes = highlightFixes(doc, lines);
	if (fixes.length === 0) view.dispatch(first);
	else view.dispatch(view.state.update(...specs, { changes: fixes, sequential: true }));
}

/** True when any line of a block contains an HTML tag, such as `<u>` or a colored span. */
export function blockHasHtml(doc: Text, range: { start: number; end: number }): boolean {
	return blockContentRanges(doc, range).some((r) => /<\/?[a-zA-Z][^>]*>/.test(doc.sliceString(r.from, r.to)));
}

/** Gives every line of a block a background span (see `setBackgroundSpan`), or removes it. */
export function setBlockBackgroundSpan(view: EditorView, range: { start: number; end: number }, color: string | null): boolean {
	const { state } = view;
	const cssVar = color === null ? null : highlightVariable(color);
	const changes = blockContentRanges(state.doc, range).map((r) => styleChange(state.doc, r.from, r.to, "background-color", cssVar).changes);
	if (changes.length === 0) return false;
	view.dispatch({ changes, userEvent: "input" });
	return true;
}
