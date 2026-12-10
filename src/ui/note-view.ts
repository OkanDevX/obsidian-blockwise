import type { EditorView } from "@codemirror/view";

/**
 * True for the editor of a note tab. Canvas cards, hover previews and notes
 * embedded in other notes also use editors; Blockwise's handles and hints
 * stay out of those.
 */
export function isNoteEditor(view: EditorView): boolean {
	const dom = view.dom;
	return dom.closest('.workspace-leaf-content[data-type="markdown"]') !== null && dom.closest(".markdown-embed, .hover-popover") === null;
}
