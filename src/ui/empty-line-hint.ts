/**
 * A faint "Type / to insert a block" hint on the empty line the cursor is on,
 * as in Notion. It is a widget, never part of the note's text.
 */

import type { Extension } from "@codemirror/state";
import { Decoration, type DecorationSet, type EditorView, type PluginValue, ViewPlugin, type ViewUpdate, WidgetType } from "@codemirror/view";
import { findFence } from "../blocks";
import { isNoteEditor } from "./note-view";

const HINT = "Type / to insert a block";

class HintWidget extends WidgetType {
	toDOM(): HTMLElement {
		const span = document.createElement("span");
		span.className = "blockwise-empty-hint";
		span.textContent = HINT;
		span.setAttribute("aria-hidden", "true");
		return span;
	}

	eq(): boolean {
		return true;
	}

	ignoreEvent(): boolean {
		return true;
	}
}

const hint = Decoration.widget({ widget: new HintWidget(), side: 1 });

export function emptyLineHint(enabled: () => boolean): Extension {
	return ViewPlugin.fromClass(
		class implements PluginValue {
			decorations: DecorationSet;

			constructor(view: EditorView) {
				this.decorations = this.build(view);
			}

			update(update: ViewUpdate): void {
				if (update.docChanged || update.selectionSet || update.focusChanged) this.decorations = this.build(update.view);
			}

			private build(view: EditorView): DecorationSet {
				const { state } = view;
				const range = state.selection.main;
				if (!enabled() || !view.hasFocus || !range.empty || state.selection.ranges.length > 1) return Decoration.none;
				const line = state.doc.lineAt(range.head);
				if (line.length > 0 || findFence(state.doc, line.number) || !isNoteEditor(view)) return Decoration.none;
				return Decoration.set([hint.range(line.from)]);
			}
		},
		{ decorations: (plugin) => plugin.decorations },
	);
}
