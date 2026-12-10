/**
 * Floating toolbar shown above selected text: change the block type, and
 * bold, italic, underline, strikethrough, code, highlight and link.
 */

import { type EditorState, type Extension, StateEffect, StateField, type Text } from "@codemirror/state";
import { EditorView, type PluginValue, showTooltip, type Tooltip, type TooltipView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { type App, Menu, setIcon } from "obsidian";
import { detectBlockType, findFence, getBlockType } from "../blocks";
import { type OpsOptions, toggleWrap, turnInto } from "../ops";
import { addTurnIntoItems } from "./menus";

export interface ToolbarHost {
	app: App;
	enabled(): boolean;
	opsOptions(): OpsOptions;
	/** Keyboard shortcut of a toolbar button, shown in its tooltip. */
	shortcut?(buttonId: string): string | null;
	/** Adds the color items, if colors are available. */
	addColorItems?(menu: Menu, view: EditorView): void;
}

interface UiState {
	pointerDown: boolean;
	focused: boolean;
}

const setPointerDown = StateEffect.define<boolean>();
const setFocused = StateEffect.define<boolean>();

const uiField = StateField.define<UiState>({
	create: () => ({ pointerDown: false, focused: false }),
	update(value, tr) {
		for (const effect of tr.effects) {
			if (effect.is(setPointerDown)) value = { ...value, pointerDown: effect.value };
			if (effect.is(setFocused)) value = { ...value, focused: effect.value };
		}
		return value;
	},
});

interface FormatButton {
	id: string;
	label: string;
	icon: string;
	/** Obsidian command to run; `run` is used when it is missing. */
	command?: string;
	run: (view: EditorView) => void;
	active?: (state: EditorState) => boolean;
}

export function selectionToolbar(host: ToolbarHost): Extension {
	const create = (view: EditorView): TooltipView => new Toolbar(view, host);

	const compute = (state: EditorState): Tooltip | null => {
		const ui = state.field(uiField);
		if (!host.enabled() || ui.pointerDown || !ui.focused) return null;
		if (state.selection.ranges.length !== 1) return null;
		const range = state.selection.main;
		if (range.empty) return null;
		if (findFence(state.doc, state.doc.lineAt(range.from).number)) return null;
		return { pos: range.from, end: range.to, above: true, strictSide: false, arrow: false, create };
	};

	const tooltipField = StateField.define<Tooltip | null>({
		create: () => null,
		update(value, tr) {
			const uiChanged = tr.effects.some((e) => e.is(setPointerDown) || e.is(setFocused));
			if (!tr.docChanged && !tr.selection && !uiChanged) return value;
			return compute(tr.state);
		},
		provide: (field) => showTooltip.from(field),
	});

	return [uiField, tooltipField, ViewPlugin.fromClass(PointerTracker, { eventHandlers: PointerTracker.handlers })];
}

/** Hides the toolbar while the mouse is selecting text and when the editor loses focus. */
class PointerTracker implements PluginValue {
	static handlers = {
		mousedown(this: PointerTracker, event: MouseEvent) {
			if (event.button !== 0) return;
			this.down = true;
			this.syncPointer();
		},
	};

	/** Whether the mouse button is down right now, kept in step with the events. */
	private down = false;

	private readonly onMouseUp = () => {
		if (!this.down) return;
		this.down = false;
		this.syncPointer();
	};

	/**
	 * Copies the mouse state into the editor state a moment later. The state is
	 * read when the timer fires, so a fast click, whose mouseup comes before the
	 * mousedown's update, cannot leave the toolbar hidden.
	 */
	private syncPointer(): void {
		window.setTimeout(() => {
			if (!this.view.dom.isConnected) return;
			if (this.view.state.field(uiField).pointerDown !== this.down) this.view.dispatch({ effects: setPointerDown.of(this.down) });
		}, 0);
	}

	constructor(private readonly view: EditorView) {
		view.dom.ownerDocument.addEventListener("mouseup", this.onMouseUp, true);
		this.set(setFocused.of(view.hasFocus));
	}

	update(update: ViewUpdate): void {
		if (update.focusChanged) this.set(setFocused.of(update.view.hasFocus));
	}

	destroy(): void {
		this.view.dom.ownerDocument.removeEventListener("mouseup", this.onMouseUp, true);
	}

	/** Effects cannot be dispatched during an update or a mouse handler, so wait a moment. */
	private set(effect: StateEffect<boolean>): void {
		window.setTimeout(() => {
			if (this.view.dom.isConnected) this.view.dispatch({ effects: effect });
		}, 0);
	}
}

class Toolbar implements TooltipView {
	readonly dom: HTMLElement;
	private readonly typeLabel: HTMLElement;
	private readonly buttons: { button: HTMLElement; spec: FormatButton }[] = [];

	constructor(
		private readonly view: EditorView,
		private readonly host: ToolbarHost,
	) {
		this.dom = createDiv({ cls: "blockwise-toolbar" });
		// Keep the editor focused and the selection in place when clicking the toolbar.
		this.dom.addEventListener("mousedown", (e) => e.preventDefault());

		const typeButton = this.dom.createEl("button", { cls: "blockwise-toolbar-type", attr: { "aria-label": "Turn into" } });
		this.typeLabel = typeButton.createSpan();
		setIcon(typeButton.createSpan({ cls: "blockwise-toolbar-chevron" }), "chevron-down");
		typeButton.addEventListener("click", () => this.openTurnIntoMenu(typeButton));

		this.dom.createDiv({ cls: "blockwise-toolbar-separator" });
		for (const spec of this.formatButtons()) {
			const key = host.shortcut?.(spec.id);
			const button = this.dom.createEl("button", { attr: { "aria-label": key ? `${spec.label} (${key})` : spec.label } });
			setIcon(button, spec.icon);
			button.addEventListener("click", () => this.runFormat(spec));
			this.buttons.push({ button, spec });
		}

		if (host.addColorItems) {
			this.dom.createDiv({ cls: "blockwise-toolbar-separator" });
			const colorButton = this.dom.createEl("button", { attr: { "aria-label": "Color" } });
			setIcon(colorButton, "palette");
			colorButton.addEventListener("click", () => this.openColorMenu(colorButton));
		}

		this.refresh(view.state);
	}

	update(update: ViewUpdate): void {
		if (update.docChanged || update.selectionSet) this.refresh(update.state);
	}

	private refresh(state: EditorState): void {
		const line = state.doc.lineAt(state.selection.main.from).number;
		this.typeLabel.setText(getBlockType(detectBlockType(state.doc, line)).name);
		for (const { button, spec } of this.buttons) button.toggleClass("is-active", spec.active?.(state) ?? false);
	}

	private formatButtons(): FormatButton[] {
		return [
			{ id: "bold", label: "Bold", icon: "bold", command: "editor:toggle-bold", run: (v) => toggleWrap(v, "**", "**"), active: (s) => markerRun(s, "*") >= 2 || markerRun(s, "_") >= 2 },
			{ id: "italic", label: "Italic", icon: "italic", command: "editor:toggle-italics", run: (v) => toggleWrap(v, "*", "*"), active: (s) => markerRun(s, "*") % 2 === 1 || markerRun(s, "_") % 2 === 1 },
			{ id: "underline", label: "Underline", icon: "underline", run: (v) => toggleWrap(v, "<u>", "</u>"), active: (s) => wrapped(s, "<u>", "</u>") },
			{ id: "strikethrough", label: "Strikethrough", icon: "strikethrough", command: "editor:toggle-strikethrough", run: (v) => toggleWrap(v, "~~", "~~"), active: (s) => wrapped(s, "~~", "~~") },
			{ id: "code", label: "Inline code", icon: "code", command: "editor:toggle-code", run: (v) => toggleWrap(v, "`", "`"), active: (s) => wrapped(s, "`", "`") },
			{ id: "highlight", label: "Highlight", icon: "highlighter", command: "editor:toggle-highlight", run: (v) => toggleWrap(v, "==", "=="), active: (s) => wrapped(s, "==", "==") },
			{ id: "link", label: "Link", icon: "link", command: "editor:insert-link", run: (v) => toggleWrap(v, "[", "]()") },
		];
	}

	private runFormat(spec: FormatButton): void {
		const commands = (this.host.app as unknown as { commands?: { executeCommandById?: (id: string) => boolean } }).commands;
		const ran = spec.command && commands?.executeCommandById ? commands.executeCommandById(spec.command) : false;
		if (!ran) spec.run(this.view);
		this.view.focus();
	}

	private openTurnIntoMenu(anchor: HTMLElement): void {
		const { state } = this.view;
		const current = detectBlockType(state.doc, state.doc.lineAt(state.selection.main.from).number);
		const menu = new Menu();
		addTurnIntoItems(menu, current, (type) => {
			turnInto(this.view, type, this.host.opsOptions());
			this.view.focus();
		});
		showBelow(menu, anchor);
	}

	private openColorMenu(anchor: HTMLElement): void {
		const menu = new Menu();
		this.host.addColorItems?.(menu, this.view);
		showBelow(menu, anchor);
	}
}

function showBelow(menu: Menu, anchor: HTMLElement): void {
	const rect = anchor.getBoundingClientRect();
	menu.showAtPosition({ x: rect.left, y: rect.bottom + 4 }, anchor.ownerDocument);
}

/** Selection text wrapped in `open`/`close`, inside or just outside the selection. */
function wrapped(state: EditorState, open: string, close: string): boolean {
	const { from, to } = state.selection.main;
	const doc = state.doc;
	const text = doc.sliceString(from, to);
	if (text.length >= open.length + close.length && text.startsWith(open) && text.endsWith(close)) return true;
	return from >= open.length && doc.sliceString(from - open.length, from) === open && doc.sliceString(to, to + close.length) === close;
}

/** How many `ch` markers wrap the selection on both sides (inside or outside it). */
function markerRun(state: EditorState, ch: string): number {
	const { from, to } = state.selection.main;
	const doc = state.doc;
	const inside = Math.min(countForward(doc, from, to, ch), countBackward(doc, to, from, ch));
	if (inside > 0 && to - from > inside * 2) return inside;
	return Math.min(countBackward(doc, from, Math.max(0, from - 3), ch), countForward(doc, to, Math.min(doc.length, to + 3), ch));
}

function countForward(doc: Text, from: number, limit: number, ch: string): number {
	let n = 0;
	while (from + n < limit && doc.sliceString(from + n, from + n + 1) === ch) n++;
	return n;
}

function countBackward(doc: Text, to: number, limit: number, ch: string): number {
	let n = 0;
	while (to - n > limit && doc.sliceString(to - n - 1, to - n) === ch) n++;
	return n;
}
