/**
 * Notion-style keyboard shortcuts, as a CodeMirror keymap.
 *
 * Obsidian's own hotkeys run before any editor keymap, so every key here is
 * one that Obsidian leaves free by default. `Mod-Enter` is the exception:
 * Obsidian's "Open link under cursor in new tab" takes it, so `ctrl-enter.ts`
 * handles it there; the entry below covers users who moved that hotkey.
 */

import { Prec, type Extension } from "@codemirror/state";
import { keymap, type EditorView, type KeyBinding } from "@codemirror/view";
import { Platform } from "obsidian";
import type { BlockTypeId } from "./blocks";
import { duplicateBlock, insertLine, moveBlock, toggleWrap, turnInto, type OpsOptions } from "./ops";

export type ShortcutGroup = "formatting" | "blocks" | "turnInto";

interface Shortcut {
	group: ShortcutGroup;
	key: string;
	label: string;
	run: (view: EditorView, options: OpsOptions) => boolean;
}

/** Notion's "turn into" shortcuts: Ctrl+Shift+0–8 on Windows and Linux, Cmd+Option+0–8 on macOS. */
const TURN_INTO_KEYS: [string, BlockTypeId, string][] = [
	["0", "text", "Text"],
	["1", "h1", "Heading 1"],
	["2", "h2", "Heading 2"],
	["3", "h3", "Heading 3"],
	["4", "todo", "To-do list"],
	["5", "bullet", "Bulleted list"],
	["6", "numbered", "Numbered list"],
	["7", "toggle", "Toggle"],
	["8", "code", "Code block"],
];

function shortcuts(): Shortcut[] {
	// Cmd+Shift+3/4/5 take screenshots on macOS, so use Cmd+Option there, as Notion does.
	const turnIntoModifier = Platform.isMacOS ? "Mod-Alt-" : "Mod-Shift-";
	return [
		{ group: "formatting", key: "Mod-u", label: "Underline", run: (v) => toggleWrap(v, "<u>", "</u>") },
		{ group: "formatting", key: "Mod-Shift-h", label: "Highlight", run: (v) => toggleWrap(v, "==", "==") },
		{ group: "formatting", key: "Mod-Shift-x", label: "Strikethrough", run: (v) => toggleWrap(v, "~~", "~~") },
		{ group: "blocks", key: "Mod-Enter", label: "New line below", run: (v) => insertLine(v, true) },
		{ group: "blocks", key: "Mod-Shift-Enter", label: "New line above", run: (v) => insertLine(v, false) },
		{ group: "blocks", key: "Mod-Shift-d", label: "Duplicate block", run: (v) => duplicateBlock(v) },
		{ group: "blocks", key: "Alt-ArrowUp", label: "Move block up", run: (v) => moveBlock(v, "up") },
		{ group: "blocks", key: "Alt-ArrowDown", label: "Move block down", run: (v) => moveBlock(v, "down") },
		...TURN_INTO_KEYS.map(
			([digit, type, label]): Shortcut => ({
				group: "turnInto",
				key: turnIntoModifier + digit,
				label: `Turn into ${label.toLowerCase()}`,
				run: (v, options) => turnInto(v, type, options),
			}),
		),
	];
}

export interface KeymapConfig {
	groups: Record<ShortcutGroup, boolean>;
	options: () => OpsOptions;
}

export function buildKeymap(config: KeymapConfig): Extension {
	const bindings: KeyBinding[] = shortcuts()
		.filter((s) => config.groups[s.group])
		.map((s) => ({ key: s.key, run: (view) => s.run(view, config.options()), preventDefault: true }));
	return Prec.high(keymap.of(bindings));
}

/** Human-readable key, for example `Ctrl+Shift+1` or `⌘⌥1`. */
export function formatKey(key: string): string {
	const parts = key.split("-");
	const names: Record<string, [string, string]> = {
		Mod: ["Ctrl", "⌘"],
		Ctrl: ["Ctrl", "⌃"],
		Meta: ["Win", "⌘"],
		Shift: ["Shift", "⇧"],
		Alt: ["Alt", "⌥"],
		ArrowUp: ["↑", "↑"],
		ArrowDown: ["↓", "↓"],
		Enter: ["Enter", "↩"],
	};
	const mac = Platform.isMacOS;
	const labels = parts.map((p) => {
		const known = names[p];
		if (known) return mac ? known[1] : known[0];
		return p.length === 1 ? p.toUpperCase() : p;
	});
	return mac ? labels.join("") : labels.join("+");
}

/** The built-in shortcut with `key`, formatted, when its group is turned on. */
export function builtInShortcut(key: string, groups: Record<ShortcutGroup, boolean>): string | null {
	const shortcut = shortcuts().find((s) => s.key === key);
	return shortcut && groups[shortcut.group] ? formatKey(shortcut.key) : null;
}

export function describeShortcuts(group: ShortcutGroup): { keys: string; label: string }[] {
	return shortcuts()
		.filter((s) => s.group === group)
		.map((s) => ({ keys: formatKey(s.key), label: s.label }));
}
