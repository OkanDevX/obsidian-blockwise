/**
 * Block types and the Markdown line syntax behind them.
 *
 * Blockwise never changes how notes are stored: every block is plain
 * Markdown. A "block" is a line (paragraph, heading, list item), a list item
 * together with its nested children, a blockquote or callout, or a fenced
 * code block.
 */

import type { Text } from "@codemirror/state";

export type BlockTypeId =
	| "text"
	| "h1"
	| "h2"
	| "h3"
	| "h4"
	| "bullet"
	| "numbered"
	| "todo"
	| "quote"
	| "callout"
	| "toggle"
	| "code";

export interface BlockType {
	id: BlockTypeId;
	name: string;
	description: string;
	/** Lucide icon name, as accepted by Obsidian's `setIcon`. */
	icon: string;
	/** Extra words matched by the slash menu and the "Turn into" picker. */
	aliases: string[];
}

export const BLOCK_TYPES: BlockType[] = [
	{ id: "text", name: "Text", description: "Plain paragraph", icon: "pilcrow", aliases: ["paragraph", "plain"] },
	{ id: "h1", name: "Heading 1", description: "Big section heading", icon: "heading-1", aliases: ["h1", "title", "#"] },
	{ id: "h2", name: "Heading 2", description: "Medium section heading", icon: "heading-2", aliases: ["h2", "subtitle", "##"] },
	{ id: "h3", name: "Heading 3", description: "Small section heading", icon: "heading-3", aliases: ["h3", "###"] },
	{ id: "h4", name: "Heading 4", description: "Smallest section heading", icon: "heading-4", aliases: ["h4", "####"] },
	{ id: "bullet", name: "Bulleted list", description: "Simple bulleted list", icon: "list", aliases: ["bullet", "ul", "unordered", "-"] },
	{ id: "numbered", name: "Numbered list", description: "List with numbering", icon: "list-ordered", aliases: ["number", "ol", "ordered", "1."] },
	{ id: "todo", name: "To-do list", description: "Track tasks with checkboxes", icon: "list-todo", aliases: ["todo", "task", "checkbox", "check", "[]"] },
	{ id: "quote", name: "Quote", description: "Capture a quote", icon: "quote", aliases: ["blockquote", ">"] },
	{ id: "callout", name: "Callout", description: "Make writing stand out", icon: "message-square-warning", aliases: ["note", "info", "admonition"] },
	{ id: "toggle", name: "Toggle", description: "Collapsible block that hides its content", icon: "chevron-right", aliases: ["fold", "collapse", "details", "foldable"] },
	{ id: "code", name: "Code", description: "Fenced code block", icon: "code", aliases: ["codeblock", "fence", "```"] },
];

export function getBlockType(id: BlockTypeId): BlockType {
	const type = BLOCK_TYPES.find((t) => t.id === id);
	if (!type) throw new Error(`Unknown block type: ${id}`);
	return type;
}

/** Leading list, heading or task marker of a line (quote markers excluded). */
const MARKER_RE = /^(#{1,6}(?:[ \t]+|$)|[-*+][ \t]+\[.\](?:[ \t]+|$)|[-*+](?:[ \t]+|$)|\d{1,9}[.)](?:[ \t]+|$))/;
const QUOTE_RE = /^[ \t]*(?:>[ \t]?)+/;
const FENCE_RE = /^[ \t]*(`{3,}|~{3,})/;
const CALLOUT_HEADER_RE = /^\[!([^\]]+)\]([+-]?)[ \t]*(.*)$/;
const INDENT_RE = /^[ \t]*/;

export interface ParsedLine {
	indent: string;
	/** Quote prefix such as `> ` or `> > ` (empty when the line is not quoted). */
	quote: string;
	/** List, heading or task marker such as `- `, `1. `, `- [ ] `, `## `. */
	marker: string;
	content: string;
}

export function parseLine(text: string): ParsedLine {
	let rest = text;
	let quote = "";
	const quoteMatch = QUOTE_RE.exec(rest);
	if (quoteMatch) {
		quote = quoteMatch[0];
		rest = rest.slice(quote.length);
	}
	const indent = INDENT_RE.exec(rest)?.[0] ?? "";
	rest = rest.slice(indent.length);
	const markerMatch = MARKER_RE.exec(rest);
	const marker = markerMatch ? markerMatch[0] : "";
	return { indent, quote, marker, content: rest.slice(marker.length) };
}

export function indentWidth(text: string): number {
	const indent = INDENT_RE.exec(text)?.[0] ?? "";
	let width = 0;
	for (const ch of indent) width += ch === "\t" ? 4 : 1;
	return width;
}

export function isBlank(text: string): boolean {
	return text.trim().length === 0;
}

export function isListLine(text: string): boolean {
	const { marker } = parseLine(text);
	return marker.length > 0 && !marker.startsWith("#");
}

export function isQuoteLine(text: string): boolean {
	return QUOTE_RE.test(text);
}

export function isFenceLine(text: string): boolean {
	return FENCE_RE.test(text);
}

export function parseCalloutHeader(textAfterQuote: string): { type: string; fold: string; title: string } | null {
	const m = CALLOUT_HEADER_RE.exec(textAfterQuote);
	return m ? { type: m[1], fold: m[2], title: m[3] } : null;
}

/** Line range, 1-based and inclusive, as in CodeMirror's `Text.line()`. */
export interface LineRange {
	start: number;
	end: number;
}

/**
 * Every fenced code block that starts on or before `lastLine`, fences
 * included. An unclosed fence runs to the end of the document, as in Markdown.
 */
export function fencesUpTo(doc: Text, lastLine: number): LineRange[] {
	const fences: LineRange[] = [];
	let open: { line: number; char: string; length: number } | null = null;
	for (let n = 1; n <= doc.lines; n++) {
		const text = doc.line(n).text;
		const m = FENCE_RE.exec(text);
		if (!open) {
			if (n > lastLine) break;
			if (m) open = { line: n, char: m[1][0], length: m[1].length };
		} else if (m && m[1][0] === open.char && m[1].length >= open.length && text.trim() === m[1]) {
			fences.push({ start: open.line, end: n });
			open = null;
		}
	}
	if (open) fences.push({ start: open.line, end: doc.lines });
	return fences;
}

/** The fenced code block containing `lineNo`, fences included. */
export function findFence(doc: Text, lineNo: number): LineRange | null {
	return fencesUpTo(doc, lineNo).find((f) => lineNo >= f.start && lineNo <= f.end) ?? null;
}

export type FenceRole = "fence" | "code" | null;

/** For each line from `start` to `end`: a fence line, a line of code, or neither. */
export function fenceRoles(doc: Text, start: number, end: number): FenceRole[] {
	const fences = fencesUpTo(doc, end);
	const roles: FenceRole[] = [];
	for (let n = start; n <= end; n++) {
		const fence = fences.find((f) => n >= f.start && n <= f.end);
		if (!fence) roles.push(null);
		else if (n === fence.start || (n === fence.end && isFenceLine(doc.line(n).text))) roles.push("fence");
		else roles.push("code");
	}
	return roles;
}

/** The run of consecutive quote (or callout) lines around `lineNo`. */
export function findQuote(doc: Text, lineNo: number): LineRange | null {
	if (!isQuoteLine(doc.line(lineNo).text)) return null;
	let start = lineNo;
	let end = lineNo;
	while (start > 1 && isQuoteLine(doc.line(start - 1).text)) start--;
	while (end < doc.lines && isQuoteLine(doc.line(end + 1).text)) end++;
	return { start, end };
}

/** The run of consecutive table rows (lines starting with `|`) around `lineNo`. */
export function findTable(doc: Text, lineNo: number): LineRange | null {
	const isRow = (n: number) => /^[ \t]*\|/.test(doc.line(n).text);
	if (!isRow(lineNo)) return null;
	let start = lineNo;
	let end = lineNo;
	while (start > 1 && isRow(start - 1)) start--;
	while (end < doc.lines && isRow(end + 1)) end++;
	return { start, end };
}

/** Code fence, quote/callout or table around `lineNo`, if any. */
export function findContainer(doc: Text, lineNo: number): LineRange | null {
	return findFence(doc, lineNo) ?? findQuote(doc, lineNo) ?? findTable(doc, lineNo);
}

/**
 * The block that starts at `lineNo`: a whole code block or quote, a list item
 * with its nested children, or the line itself.
 */
export function blockAt(doc: Text, lineNo: number): LineRange {
	const container = findContainer(doc, lineNo);
	if (container) return container;
	const text = doc.line(lineNo).text;
	let end = lineNo;
	if (isListLine(text)) {
		const width = indentWidth(text);
		while (end < doc.lines) {
			const next = doc.line(end + 1).text;
			if (isBlank(next) || indentWidth(next) <= width) break;
			end++;
		}
	}
	return { start: lineNo, end };
}

/** Lines covered by a selection, widened to whole blocks. */
export function blocksInRange(doc: Text, fromLine: number, toLine: number): LineRange {
	const first = blockAt(doc, fromLine);
	const last = blockAt(doc, toLine);
	return { start: Math.min(first.start, last.start), end: Math.max(first.end, last.end) };
}

/**
 * The marker that should start a new line inserted next to `text`, so that a
 * list keeps going: `- `, `- [ ] `, the next number, or the quote prefix.
 */
export function continuationPrefix(text: string, numberOffset = 1): string {
	const { quote, indent, marker } = parseLine(text);
	let quotePrefix = quote;
	if (quote && !/[ \t]$/.test(quote)) quotePrefix += " ";
	let next = "";
	if (/^[-*+][ \t]+\[.\]/.test(marker)) next = `${marker[0]} [ ] `;
	else if (/^[-*+]/.test(marker)) next = `${marker[0]} `;
	else if (/^\d/.test(marker)) {
		const m = /^(\d+)([.)])/.exec(marker);
		if (m) next = `${Math.max(1, Number(m[1]) + numberOffset)}${m[2]} `;
	}
	return quotePrefix + (next ? indent + next : "");
}

/** The type of the block at `lineNo`, as shown in "Turn into" menus. */
export function detectBlockType(doc: Text, lineNo: number): BlockTypeId {
	if (findFence(doc, lineNo)) return "code";
	const quote = findQuote(doc, lineNo);
	if (quote) {
		const header = parseCalloutHeader(parseLine(doc.line(quote.start).text).content);
		if (!header) return "quote";
		if (lineNo === quote.start) return header.fold === "-" ? "toggle" : "callout";
	}
	return lineType(doc.line(lineNo).text);
}

function lineType(text: string): BlockTypeId {
	const { marker } = parseLine(text);
	const heading = /^(#{1,6})(?:[ \t]|$)/.exec(marker);
	if (heading) return `h${Math.min(heading[1].length, 4)}` as BlockTypeId;
	if (/^[-*+][ \t]+\[.\]/.test(marker)) return "todo";
	if (/^[-*+]/.test(marker)) return "bullet";
	if (/^\d/.test(marker)) return "numbered";
	return "text";
}

/**
 * The block a block handle stands for at `lineNo`: a whole code block or
 * quote, or a single line (list items get their own handle, and move with
 * their nested items). `null` for an empty line.
 */
export function handleBlockAt(doc: Text, lineNo: number): LineRange | null {
	const container = findContainer(doc, lineNo);
	if (container) return container;
	if (isBlank(doc.line(lineNo).text)) return null;
	return blockAt(doc, lineNo);
}
