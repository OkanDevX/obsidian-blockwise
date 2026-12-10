import type { EditorView } from "@codemirror/view";
import type { Editor } from "obsidian";

/**
 * The CodeMirror 6 view behind an Obsidian editor. Obsidian exposes it as
 * `editor.cm` without declaring it in its type definitions.
 */
export function getEditorView(editor: Editor): EditorView | null {
	return (editor as unknown as { cm?: EditorView }).cm ?? null;
}
