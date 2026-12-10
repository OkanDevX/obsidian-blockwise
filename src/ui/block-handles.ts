/**
 * Block handles: when the mouse is over a block, a `+` button and a `⋮⋮`
 * grip appear in the left margin. `+` adds a block below (Alt-click: above)
 * and opens the slash menu; the grip opens the block menu, and dragging it
 * moves the block.
 */

import type { Extension } from "@codemirror/state";
import { type EditorView, type PluginValue, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { Menu, setIcon } from "obsidian";
import { detectBlockType, findFence, handleBlockAt, isBlank, type LineRange } from "../blocks";
import { isNoteEditor } from "./note-view";
import { deleteBlock, duplicateBlock, insertBlockWithMenu, moveBlock, moveLinesTo, type OpsOptions, selectLine, turnInto } from "../ops";
import { addSubmenu, addTurnIntoItems } from "./menus";

export interface HandlesHost {
	enabled(): boolean;
	opsOptions(): OpsOptions;
	/** Adds the color items to the block menu, if colors are available. */
	addBlockColorItems?(menu: Menu, view: EditorView, block: LineRange): void;
}

const HANDLE_HEIGHT = 24;
/** Space between the handles and the text, leaving room for Obsidian's fold arrow. */
const GAP = 26;
/** Mouse movement that turns a press on the grip into a drag. */
const DRAG_THRESHOLD = 4;
/** Width of the two handles, as set in styles.css. */
const HANDLES_WIDTH = 45;
/** Room the handles need left of the text: the handles, the gap and a small margin. */
const REQUIRED_SPACE = HANDLES_WIDTH + GAP + 4;

export function blockHandles(host: HandlesHost): Extension {
	return ViewPlugin.define((view) => new BlockHandles(view, host));
}

interface DropTarget {
	/** Line the block will start at, counted in the current document. */
	before: number;
	/** Position of the drop indicator, relative to the editor. */
	y: number;
	left: number;
	width: number;
}

class BlockHandles implements PluginValue {
	private readonly dom: HTMLElement;
	private readonly indicator: HTMLElement;
	private block: LineRange | null = null;
	private drag: { pointerId: number; startX: number; startY: number; active: boolean; target: DropTarget | null } | null = null;

	constructor(
		private readonly view: EditorView,
		private readonly host: HandlesHost,
	) {
		this.dom = view.dom.createDiv({ cls: "blockwise-handles" });
		this.dom.hide();

		const plus = this.dom.createDiv({ cls: "blockwise-handle", attr: { "aria-label": "Click to add below\nAlt-click to add above" } });
		setIcon(plus, "plus");
		plus.addEventListener("mousedown", (e) => e.preventDefault());
		plus.addEventListener("click", (e) => this.onPlus(e));

		const grip = this.dom.createDiv({ cls: "blockwise-handle blockwise-grip", attr: { "aria-label": "Drag to move\nClick to open menu" } });
		setIcon(grip, "grip-vertical");
		grip.addEventListener("pointerdown", (e) => this.onGripDown(e, grip));
		grip.addEventListener("pointermove", (e) => this.onGripMove(e));
		grip.addEventListener("pointerup", (e) => this.onGripUp(e));
		grip.addEventListener("pointercancel", () => this.endDrag());

		this.indicator = view.dom.createDiv({ cls: "blockwise-drop-indicator" });
		this.indicator.hide();

		view.dom.addEventListener("mousemove", this.onMouseMove);
		view.dom.addEventListener("mouseleave", this.onMouseLeave);
		view.scrollDOM.addEventListener("scroll", this.onScroll, { passive: true });
		this.measureMargin();
	}

	update(update: ViewUpdate): void {
		if (update.geometryChanged) this.measureMargin();
		if (this.drag?.active) return;
		if (update.docChanged || update.geometryChanged) this.hide();
		if (update.docChanged || update.geometryChanged || update.selectionSet || update.focusChanged) {
			// Reading positions is not allowed during an update, so wait for the measure phase.
			const focusChanged = update.focusChanged;
			this.view.requestMeasure({
				key: this.cursorLineKey,
				read: () => {
					// Leave the handles alone while they show the block under the mouse.
					if (this.dom.isShown() && !this.onCursorLine && !focusChanged) return { skip: true as const };
					const lineNo = this.isActive() ? this.cursorBlankLine() : null;
					if (lineNo === null) return null;
					const block = { start: lineNo, end: lineNo };
					return { block, placement: this.placement(block) };
				},
				write: (result) => {
					if (this.drag || result?.skip) return;
					if (!result) return this.hide();
					this.place(result.block, result.placement);
					this.onCursorLine = true;
				},
			});
		}
	}

	private readonly cursorLineKey = {};
	/** The handles show the cursor's empty line, not the block under the mouse. */
	private onCursorLine = false;

	destroy(): void {
		this.setExtraMargin(null);
		this.view.dom.removeEventListener("mousemove", this.onMouseMove);
		this.view.dom.removeEventListener("mouseleave", this.onMouseLeave);
		this.view.scrollDOM.removeEventListener("scroll", this.onScroll);
		this.dom.remove();
		this.indicator.remove();
	}

	/** Handles are shown in note tabs only: not in canvas cards, hover previews or embeds. */
	private isActive(): boolean {
		return this.host.enabled() && isNoteEditor(this.view);
	}

	/**
	 * The empty line the cursor is on, if any. Like in Notion, clicking an
	 * empty line makes it a block of its own and shows its handles.
	 */
	private cursorBlankLine(): number | null {
		const { state } = this.view;
		const range = state.selection.main;
		if (!this.view.hasFocus || !range.empty || state.selection.ranges.length > 1) return null;
		const line = state.doc.lineAt(range.head);
		if (!isBlank(line.text) || findFence(state.doc, line.number)) return null;
		return line.number;
	}

	/** Shows the handles on the cursor's empty line, or hides them. */
	private showCursorLineOrHide(): void {
		const lineNo = this.isActive() ? this.cursorBlankLine() : null;
		if (lineNo === null) return this.hide();
		this.show({ start: lineNo, end: lineNo });
		this.onCursorLine = true;
	}

	/* ----------------------- room for the handles ----------------------- */

	/** Left padding of the editor before Blockwise changed it. */
	private basePadding: number | null = null;
	private extraPadding: number | null = null;

	/**
	 * In a narrow pane Obsidian leaves little room left of the text, and the
	 * handles would cover it. When that happens, widen the editor's left
	 * padding just enough for them; wide panes are left as they are.
	 */
	private measureMargin(): void {
		this.view.requestMeasure({
			key: this,
			read: (view) => {
				if (!this.isActive()) return null;
				const scroller = view.scrollDOM;
				const sizer = view.contentDOM.closest(".cm-sizer");
				if (!(sizer instanceof HTMLElement)) return null;
				const style = getComputedStyle(scroller);
				const base = this.extraPadding === null ? parseFloat(style.paddingLeft) : (this.basePadding ?? 0);
				const paddingRight = parseFloat(style.paddingRight);
				const maxWidth = parseFloat(getComputedStyle(sizer).maxWidth);
				// Space left of the text with Obsidian's own padding: the padding, half of
				// what readable line width leaves free, and anything inside the sizer.
				const slack = Number.isFinite(maxWidth) ? Math.max(0, (scroller.clientWidth - base - paddingRight - maxWidth) / 2) : 0;
				const inner = view.contentDOM.getBoundingClientRect().left - sizer.getBoundingClientRect().left;
				const natural = base + slack + inner;
				return { base, extra: natural >= REQUIRED_SPACE ? null : Math.ceil(REQUIRED_SPACE - natural) };
			},
			write: (result) => {
				if (!result) return this.setExtraMargin(null);
				this.basePadding = result.base;
				this.setExtraMargin(result.extra);
			},
		});
	}

	private setExtraMargin(extra: number | null): void {
		if (extra === this.extraPadding) return;
		this.extraPadding = extra;
		const scroller = this.view.scrollDOM;
		if (extra === null) scroller.style.removeProperty("padding-left");
		else scroller.style.setProperty("padding-left", `${(this.basePadding ?? 0) + extra}px`);
	}

	/* -------------------------- showing the handles -------------------------- */

	private readonly onMouseMove = (event: MouseEvent) => {
		if (this.drag || !this.isActive()) return;
		if (event.target instanceof Node && this.dom.contains(event.target)) return;
		const lineNo = this.lineAtY(event.clientY);
		let block = lineNo === null ? null : handleBlockAt(this.view.state.doc, lineNo);
		if (!block && lineNo !== null && lineNo === this.cursorBlankLine()) block = { start: lineNo, end: lineNo };
		if (!block) return this.showCursorLineOrHide();
		if (this.block && this.block.start === block.start && this.block.end === block.end && this.dom.isShown()) return;
		this.show(block);
		this.onCursorLine = false;
	};

	private readonly onMouseLeave = (event: MouseEvent) => {
		if (this.drag) return;
		if (event.relatedTarget instanceof Node && this.view.dom.contains(event.relatedTarget)) return;
		this.showCursorLineOrHide();
	};

	private readonly onScroll = () => {
		if (!this.drag) this.showCursorLineOrHide();
	};

	/** Line under the vertical position `y`, or null outside the text. */
	private lineAtY(y: number): number | null {
		const content = this.view.contentDOM.getBoundingClientRect();
		if (y < content.top || y > content.bottom) return null;
		const pos = this.view.posAtCoords({ x: content.left + 1, y }, false);
		return this.view.state.doc.lineAt(pos).number;
	}

	/** Shows the handles next to `block`. For event handlers, outside editor updates. */
	private show(block: LineRange): void {
		this.place(block, this.placement(block));
	}

	/** Where the handles go for `block`, relative to the editor. Only reads the layout. */
	private placement(block: LineRange): { left: number; top: number } | null {
		const view = this.view;
		const line = view.state.doc.line(block.start);
		const indent = /^[ \t]*/.exec(line.text)?.[0].length ?? 0;
		const anchor = Math.min(line.from + indent, line.to);
		const coords = view.coordsAtPos(anchor, 1) ?? view.coordsAtPos(anchor, -1) ?? this.lineCoords(line.from);
		if (!coords) return null;
		const editor = view.dom.getBoundingClientRect();
		const content = view.contentDOM.getBoundingClientRect();
		const lineHeight = Math.min(coords.bottom - coords.top, view.defaultLineHeight * 2.2);
		return {
			left: Math.max(0, Math.max(coords.left, content.left) - editor.left - GAP - HANDLES_WIDTH),
			top: coords.top - editor.top + (lineHeight - HANDLE_HEIGHT) / 2,
		};
	}

	/** Shows the handles at a placement from `placement`. Only writes to the DOM. */
	private place(block: LineRange, placement: { left: number; top: number } | null): void {
		if (!placement) return this.hide();
		this.block = block;
		this.dom.show();
		this.dom.style.left = `${placement.left}px`;
		this.dom.style.top = `${placement.top}px`;
	}

	/** Top-left of a line from the layout, for lines `coordsAtPos` cannot place (an empty line at the end). */
	private lineCoords(pos: number): { left: number; top: number; bottom: number } | null {
		const view = this.view;
		const block = view.lineBlockAt(pos);
		const content = view.contentDOM.getBoundingClientRect();
		const top = view.documentTop + block.top;
		return { left: content.left, top, bottom: top + Math.min(block.height, view.defaultLineHeight) };
	}

	private hide(): void {
		this.dom.hide();
		this.block = null;
		this.onCursorLine = false;
	}

	/* ------------------------------- "+" button ------------------------------- */

	private onPlus(event: MouseEvent): void {
		if (!this.block) return;
		insertBlockWithMenu(this.view, this.block.start, event.altKey);
		this.hide();
		this.view.focus();
	}

	/* ------------------------------- block menu ------------------------------- */

	private openMenu(event: MouseEvent): void {
		const block = this.block;
		if (!block) return;
		const view = this.view;
		const select = () => selectLine(view, block.start);
		const menu = new Menu();

		addSubmenu(menu, "Turn into", "repeat", (submenu) =>
			addTurnIntoItems(submenu, detectBlockType(view.state.doc, block.start), (type) => {
				select();
				turnInto(view, type, this.host.opsOptions());
				view.focus();
			}),
		);
		this.host.addBlockColorItems?.(menu, view, block);
		menu.addSeparator();
		const action = (title: string, icon: string, run: () => void) =>
			menu.addItem((item) =>
				item
					.setTitle(title)
					.setIcon(icon)
					.onClick(() => {
						select();
						run();
						view.focus();
					}),
			);
		action("Duplicate", "copy", () => duplicateBlock(view));
		action("Move up", "arrow-up", () => moveBlock(view, "up"));
		action("Move down", "arrow-down", () => moveBlock(view, "down"));
		menu.addSeparator();
		menu.addItem((item) =>
			item
				.setTitle("Delete")
				.setIcon("trash-2")
				.setWarning(true)
				.onClick(() => {
					select();
					deleteBlock(view);
					view.focus();
				}),
		);
		menu.showAtMouseEvent(event);
	}

	/* --------------------------- grip: click or drag --------------------------- */

	private onGripDown(event: PointerEvent, grip: HTMLElement): void {
		if (event.button !== 0 || !this.block) return;
		event.preventDefault();
		grip.setPointerCapture(event.pointerId);
		this.drag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, active: false, target: null };
	}

	private onGripMove(event: PointerEvent): void {
		const drag = this.drag;
		if (!drag || drag.pointerId !== event.pointerId || !this.block) return;
		if (!drag.active) {
			if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_THRESHOLD) return;
			drag.active = true;
			this.view.dom.addClass("blockwise-dragging");
		}
		this.autoScroll(event.clientY);
		drag.target = this.dropTarget(event.clientY, this.block);
		if (drag.target) {
			this.indicator.show();
			this.indicator.style.top = `${drag.target.y}px`;
			this.indicator.style.left = `${drag.target.left}px`;
			this.indicator.style.width = `${drag.target.width}px`;
		} else {
			this.indicator.hide();
		}
	}

	private onGripUp(event: PointerEvent): void {
		const drag = this.drag;
		if (!drag || drag.pointerId !== event.pointerId) return;
		const block = this.block;
		this.endDrag();
		if (!block) return;
		if (!drag.active) {
			this.openMenu(event);
			return;
		}
		if (drag.target && moveLinesTo(this.view, block, drag.target.before)) this.view.focus();
		this.hide();
	}

	private endDrag(): void {
		this.drag = null;
		this.indicator.hide();
		this.view.dom.removeClass("blockwise-dragging");
	}

	/** Where the dragged block would land for the mouse at `y`: before or after the block under it. */
	private dropTarget(y: number, dragged: LineRange): DropTarget | null {
		const view = this.view;
		const doc = view.state.doc;
		const content = view.contentDOM.getBoundingClientRect();
		const clampedY = Math.min(Math.max(y, content.top + 1), content.bottom - 1);
		const lineNo = view.state.doc.lineAt(view.posAtCoords({ x: content.left + 1, y: clampedY }, false)).number;
		const over = handleBlockAt(doc, lineNo) ?? { start: lineNo, end: lineNo };

		const top = view.coordsAtPos(doc.line(over.start).from, 1);
		const bottom = view.coordsAtPos(doc.line(over.end).to, -1);
		if (!top || !bottom) return null;
		const after = y > (top.top + bottom.bottom) / 2;
		const before = after ? over.end + 1 : over.start;
		if (before >= dragged.start && before <= dragged.end + 1) return null;

		const editor = view.dom.getBoundingClientRect();
		return { before, y: (after ? bottom.bottom : top.top) - editor.top - 1, left: content.left - editor.left, width: content.width };
	}

	private autoScroll(y: number): void {
		const scroller = this.view.scrollDOM.getBoundingClientRect();
		const edge = 40;
		if (y < scroller.top + edge) this.view.scrollDOM.scrollBy(0, -12);
		else if (y > scroller.bottom - edge) this.view.scrollDOM.scrollBy(0, 12);
	}
}
