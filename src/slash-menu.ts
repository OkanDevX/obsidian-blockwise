/**
 * The slash menu: type `/` to insert a block or change the current one.
 */

import {
	type Editor,
	type EditorPosition,
	EditorSuggest,
	type EditorSuggestContext,
	type EditorSuggestTriggerInfo,
	moment,
	setIcon,
	type TFile,
} from "obsidian";
import type { EditorView } from "@codemirror/view";
import { BLOCK_TYPES, findFence } from "./blocks";
import { insertInline, insertSnippet, prepareBlockLine, turnInto } from "./ops";
import { getEditorView } from "./editor-view";
import type BlockwisePlugin from "./main";

export interface SlashItem {
	id: string;
	name: string;
	description: string;
	icon: string;
	aliases: string[];
	run: (view: EditorView) => void;
}

/** `/` at the start of a line or after a space or bracket, then up to 24 non-space characters. */
const TRIGGER_RE = /(?:^|[\s([{])\/([^\s/]{0,24})$/;
const TABLE = "| Column 1 | Column 2 |\n| --- | --- |\n|  |  |";

export class SlashMenu extends EditorSuggest<SlashItem> {
	private readonly items: SlashItem[];

	constructor(private readonly plugin: BlockwisePlugin) {
		super(plugin.app);
		this.limit = 50;
		this.items = this.buildItems();
		this.setInstructions([
			{ command: "↑↓", purpose: "to navigate" },
			{ command: "↵", purpose: "to insert" },
			{ command: "esc", purpose: "to dismiss" },
		]);
	}

	private buildItems(): SlashItem[] {
		const options = () => this.plugin.opsOptions();
		const blocks: SlashItem[] = BLOCK_TYPES.map((type) => ({
			id: type.id,
			name: type.name,
			description: type.description,
			icon: type.icon,
			aliases: type.aliases,
			run: (view) => {
				prepareBlockLine(view);
				turnInto(view, type.id, options());
			},
		}));
		const inserts: SlashItem[] = [
			{
				id: "divider",
				name: "Divider",
				description: "Visually divide blocks",
				icon: "minus",
				aliases: ["hr", "line", "separator", "---"],
				run: (view) => insertSnippet(view, "---", { blankLineBefore: true, lineAfter: true }),
			},
			{
				id: "table",
				name: "Table",
				description: "Markdown table with two columns",
				icon: "table",
				aliases: ["grid"],
				run: (view) => insertSnippet(view, TABLE, { blankLineBefore: true, cursor: 2, selectLength: "Column 1".length }),
			},
			{
				id: "math",
				name: "Math block",
				description: "LaTeX equation on its own line",
				icon: "sigma",
				aliases: ["equation", "latex", "tex", "$$"],
				run: (view) => insertSnippet(view, "$$\n\n$$", { cursor: 3 }),
			},
			{
				id: "link",
				name: "Link to note",
				description: "Link to another note in the vault",
				icon: "link",
				aliases: ["wikilink", "page", "mention", "[["],
				run: (view) => insertInline(view, "[[]]", -2),
			},
			{
				id: "embed",
				name: "Embed note",
				description: "Show another note, image or file inline",
				icon: "file-input",
				aliases: ["transclude", "image", "file", "![["],
				run: (view) => insertInline(view, "![[]]", -2),
			},
			{
				id: "today",
				name: "Today",
				description: "Insert today's date",
				icon: "calendar",
				aliases: ["date", "now"],
				run: (view) => insertInline(view, moment().format(this.plugin.settings.dateFormat)),
			},
		];
		return [...blocks, ...inserts];
	}

	onTrigger(cursor: EditorPosition, editor: Editor, _file: TFile | null): EditorSuggestTriggerInfo | null {
		if (!this.plugin.settings.slashMenu) return null;
		const before = editor.getLine(cursor.line).slice(0, cursor.ch);
		const match = TRIGGER_RE.exec(before);
		if (!match) return null;

		if (inFrontmatter(editor, cursor.line)) return null;
		const view = getEditorView(editor);
		if (view && findFence(view.state.doc, cursor.line + 1)) return null;

		const query = match[1];
		return {
			start: { line: cursor.line, ch: cursor.ch - query.length - 1 },
			end: cursor,
			query,
		};
	}

	getSuggestions(context: EditorSuggestContext): SlashItem[] {
		const query = context.query.toLowerCase();
		if (!query) return this.items;
		const scored: { item: SlashItem; score: number }[] = [];
		for (const item of this.items) {
			const words = [item.name.toLowerCase(), item.id, ...item.aliases.map((a) => a.toLowerCase())];
			let score = -1;
			if (words.some((w) => w === query)) score = 3;
			else if (words.some((w) => w.startsWith(query))) score = 2;
			else if (item.name.toLowerCase().split(/\s+/).some((w) => w.startsWith(query))) score = 1;
			else if (words.some((w) => w.includes(query))) score = 0;
			if (score >= 0) scored.push({ item, score });
		}
		return scored.sort((a, b) => b.score - a.score).map((s) => s.item);
	}

	renderSuggestion(item: SlashItem, el: HTMLElement): void {
		el.addClass("blockwise-slash-item");
		setIcon(el.createDiv({ cls: "blockwise-slash-icon" }), item.icon);
		const text = el.createDiv({ cls: "blockwise-slash-text" });
		text.createDiv({ cls: "blockwise-slash-name", text: item.name });
		text.createDiv({ cls: "blockwise-slash-description", text: item.description });
	}

	selectSuggestion(item: SlashItem, _evt: MouseEvent | KeyboardEvent): void {
		const context = this.context;
		if (!context) return;
		const { editor, start, end } = context;
		editor.replaceRange("", start, end);
		editor.setCursor(start);
		this.close();
		const view = getEditorView(editor);
		if (view) item.run(view);
	}
}

function inFrontmatter(editor: Editor, line: number): boolean {
	if (editor.getLine(0) !== "---") return false;
	for (let n = 1; n < editor.lineCount(); n++) {
		if (editor.getLine(n) === "---") return line <= n;
	}
	return true;
}
