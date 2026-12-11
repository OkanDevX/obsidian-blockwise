/**
 * Text and background colors.
 *
 * - Text color is stored as `<span style="color: var(--color-red)">…</span>`.
 *   It uses Obsidian's theme colors, so it fits light and dark themes.
 * - Background color uses Obsidian's own colored highlights (`==🔴text==`),
 *   available since Obsidian 1.15. On older versions the background colors
 *   are not offered. Live preview does not draw a highlight around HTML such
 *   as `<u>`, so there the background is a span with the same theme color.
 */

import type { EditorView } from "@codemirror/view";
import { EditorSelection } from "@codemirror/state";
import { editorInfoField, type Menu, type MenuItem } from "obsidian";
import type { LineRange } from "../blocks";
import {
	blockContentRanges,
	blockHasHtml,
	fixHighlightsInLines,
	hasBackgroundSpan,
	selectionTouchesHtml,
	setBackgroundSpan,
	setBlockBackgroundSpan,
	setBlockTextColor,
	setTextColor,
} from "../ops";

interface TextColor {
	name: string;
	/** Obsidian CSS variable, or null for the default color. */
	cssVar: string | null;
}

export const TEXT_COLORS: TextColor[] = [
	{ name: "Default", cssVar: null },
	{ name: "Gray", cssVar: "--text-muted" },
	{ name: "Red", cssVar: "--color-red" },
	{ name: "Orange", cssVar: "--color-orange" },
	{ name: "Yellow", cssVar: "--color-yellow" },
	{ name: "Green", cssVar: "--color-green" },
	{ name: "Cyan", cssVar: "--color-cyan" },
	{ name: "Blue", cssVar: "--color-blue" },
	{ name: "Purple", cssVar: "--color-purple" },
	{ name: "Pink", cssVar: "--color-pink" },
];

/** Obsidian's highlight colors, in its own order. */
export const BACKGROUND_COLORS = ["red", "orange", "yellow", "green", "blue", "purple"];

interface HighlightEditor {
	toggleHighlight(color?: string): void;
	isSelectionHighlighted?(): boolean;
}

/** Obsidian's colored-highlight support for this editor, if it has it. */
function highlighter(view: EditorView): HighlightEditor | null {
	const editor = view.state.field(editorInfoField, false)?.editor as unknown as Partial<HighlightEditor> | undefined;
	return typeof editor?.toggleHighlight === "function" ? (editor as HighlightEditor) : null;
}

export function supportsBackgroundColors(view: EditorView): boolean {
	return highlighter(view) !== null;
}

interface ColorTarget {
	text(cssVar: string | null): void;
	/** Sets the background to a highlight color, or removes it when `color` is null. */
	background(editor: HighlightEditor, color: string | null): void;
}

/** Removes Obsidian's highlight from the selection, if it has one. */
function removeHighlight(editor: HighlightEditor): void {
	// Toggling without a color removes the highlight, whatever its color.
	if (editor.isSelectionHighlighted?.() ?? true) editor.toggleHighlight();
}

/** Lines the selection covers. */
function selectedLines(view: EditorView): { from: number; to: number } {
	const { doc, selection } = view.state;
	return { from: doc.lineAt(selection.main.from).number, to: doc.lineAt(selection.main.to).number };
}

/** Color items for the selected text. */
export function addSelectionColorItems(menu: Menu, view: EditorView): void {
	addColorItems(menu, view, {
		text: (cssVar) => setTextColor(view, cssVar),
		background: (editor, color) => {
			// Repair highlights Obsidian cannot show first, so the new color replaces them.
			const selected = selectedLines(view);
			fixHighlightsInLines(view, selected.from, selected.to);
			// Obsidian's highlight does not show around or inside HTML such as <u>, so use a span there.
			if (hasBackgroundSpan(view.state) || selectionTouchesHtml(view.state)) {
				setBackgroundSpan(view, color);
				if (color === null && editor.isSelectionHighlighted?.()) editor.toggleHighlight();
				return;
			}
			if (color === null) return removeHighlight(editor);
			editor.toggleHighlight(color);
			const lines = selectedLines(view);
			fixHighlightsInLines(view, lines.from, lines.to);
		},
	});
}

/** Color items for a whole block. */
export function addBlockColorItems(menu: Menu, view: EditorView, block: LineRange): void {
	const ranges = blockContentRanges(view.state.doc, block);
	if (ranges.length === 0) return;
	const select = () => {
		const current = blockContentRanges(view.state.doc, block);
		if (current.length === 0) return;
		view.dispatch({ selection: EditorSelection.range(current[0].from, current[current.length - 1].to) });
	};
	addColorItems(menu, view, {
		text: (cssVar) => setBlockTextColor(view, block, cssVar),
		background: (editor, color) => {
			fixHighlightsInLines(view, block.start, block.end);
			// Lines with HTML (underline, text color) get a span; the others Obsidian's highlight.
			if (blockHasHtml(view.state.doc, block)) {
				setBlockBackgroundSpan(view, block, color);
				if (color === null) {
					select();
					if (editor.isSelectionHighlighted?.()) editor.toggleHighlight();
				}
				return;
			}
			select();
			if (color === null) return removeHighlight(editor);
			editor.toggleHighlight(color);
			fixHighlightsInLines(view, block.start, block.end);
		},
	});
}

function addColorItems(menu: Menu, view: EditorView, target: ColorTarget): void {
	addLabel(menu, "Text color");
	for (const color of TEXT_COLORS) {
		menu.addItem((item) => {
			item.setTitle(color.name)
				.setIcon("baseline")
				.onClick(() => {
					target.text(color.cssVar);
					view.focus();
				});
			tintIcon(item, color.cssVar ? `var(${color.cssVar})` : null);
		});
	}

	const editor = highlighter(view);
	if (!editor) return;
	menu.addSeparator();
	addLabel(menu, "Background");
	menu.addItem((item) =>
		item
			.setTitle("Default")
			.setIcon("highlighter")
			.onClick(() => {
				target.background(editor, null);
				view.focus();
			}),
	);
	for (const color of BACKGROUND_COLORS) {
		menu.addItem((item) => {
			item.setTitle(color[0].toUpperCase() + color.slice(1))
				.setIcon("highlighter")
				.onClick(() => {
					target.background(editor, color);
					view.focus();
				});
			tintIcon(item, `var(--color-${color})`);
		});
	}
}

/** Colors a menu item's icon. Menu items do not expose their icon element in Obsidian's types. */
function tintIcon(item: MenuItem, color: string | null): void {
	const iconEl = (item as unknown as { iconEl?: HTMLElement }).iconEl;
	if (iconEl && color) iconEl.style.color = color;
}

/** A non-clickable section title. `setIsLabel` is not in Obsidian's types, so fall back to a disabled item. */
function addLabel(menu: Menu, title: string): void {
	menu.addItem((item) => {
		item.setTitle(title);
		const setIsLabel = (item as unknown as { setIsLabel?: (isLabel: boolean) => unknown }).setIsLabel;
		if (typeof setIsLabel === "function") setIsLabel.call(item, true);
		else item.setDisabled(true);
	});
}
