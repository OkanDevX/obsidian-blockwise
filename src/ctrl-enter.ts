/**
 * Makes Ctrl/Cmd+Enter open a new line below when the cursor is not on a link.
 *
 * Obsidian binds Ctrl/Cmd+Enter to its "Open link under cursor in new tab"
 * command. Its hotkeys run before any editor keymap, and that command swallows
 * the key even when there is no link under the cursor, so a keymap entry can
 * never see it. Instead, Blockwise wraps the command: on a link it behaves
 * exactly as before; elsewhere in the editor it inserts a line below. The
 * original command is restored when the plugin unloads.
 */

import type { App, Editor } from "obsidian";
import { getEditorView } from "./editor-view";
import { insertLine } from "./ops";

const COMMAND_ID = "editor:open-link-in-new-leaf";

type CheckCallback = (checking: boolean) => boolean | void;

interface CommandRegistry {
	commands?: Record<string, { checkCallback?: CheckCallback } | undefined>;
}

/** Wraps the command and returns a function that undoes it. */
export function patchCtrlEnter(app: App, enabled: () => boolean): () => void {
	const command = (app as unknown as { commands?: CommandRegistry }).commands?.commands?.[COMMAND_ID];
	const original = command?.checkCallback;
	if (!command || !original) return () => {};

	const patched: CheckCallback = function (this: unknown, checking: boolean) {
		if (!checking && enabled() && insertLineInstead(app)) return true;
		return original.call(this, checking);
	};
	command.checkCallback = patched;

	return () => {
		if (command.checkCallback === patched) command.checkCallback = original;
	};
}

function insertLineInstead(app: App): boolean {
	// Obsidian runs hotkey commands from its keydown listener without passing
	// the event on, so read the event being dispatched right now.
	const event = (activeWindow as unknown as { event?: KeyboardEvent }).event;
	if (event?.type !== "keydown" || event.key !== "Enter" || event.shiftKey || event.altKey) return false;

	const editor = app.workspace.activeEditor?.editor;
	if (!editor) return false;
	const view = getEditorView(editor);
	if (!view || !view.hasFocus || hasLinkAtCursor(editor)) return false;

	insertLine(view, true);
	return true;
}

function hasLinkAtCursor(editor: Editor): boolean {
	const getToken = (editor as unknown as { getClickableTokenAt?: (pos: unknown) => unknown }).getClickableTokenAt;
	// Without Obsidian's own link lookup, leave the key to Obsidian.
	if (typeof getToken !== "function") return true;
	return Boolean(getToken.call(editor, editor.getCursor()));
}
