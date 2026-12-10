/**
 * Keyboard shortcuts shown in tooltips, read from what is really assigned:
 * the user's hotkeys in Settings → Hotkeys, Obsidian's defaults, and
 * Blockwise's own shortcuts when their group is turned on.
 */

import type { App } from "obsidian";
import { builtInShortcut, formatKey, type ShortcutGroup } from "./keymap";

interface Hotkey {
	modifiers: string[];
	key: string;
}

interface HotkeyManager {
	getHotkeys?(id: string): Hotkey[] | undefined;
	getDefaultHotkeys?(id: string): Hotkey[] | undefined;
}

/** Where each toolbar button's shortcut can come from, in order of preference. */
const SOURCES: Record<string, { commands: string[]; builtIn?: string }> = {
	bold: { commands: ["editor:toggle-bold"] },
	italic: { commands: ["editor:toggle-italics"] },
	underline: { commands: ["blockwise:toggle-underline"], builtIn: "Mod-u" },
	strikethrough: { commands: ["editor:toggle-strikethrough", "blockwise:toggle-strikethrough"], builtIn: "Mod-Shift-x" },
	code: { commands: ["editor:toggle-code", "blockwise:toggle-inline-code"] },
	highlight: { commands: ["editor:toggle-highlight", "blockwise:toggle-highlight"], builtIn: "Mod-Shift-h" },
	link: { commands: ["editor:insert-link"] },
};

/** The first hotkey of a command: the user's own if set (an empty list means removed), else the default. */
export function commandHotkey(app: App, commandId: string): string | null {
	const manager = (app as unknown as { hotkeyManager?: HotkeyManager }).hotkeyManager;
	if (!manager) return null;
	const custom = manager.getHotkeys?.(commandId);
	const hotkeys = custom ?? manager.getDefaultHotkeys?.(commandId) ?? [];
	const first = hotkeys[0];
	return first ? formatKey([...first.modifiers, first.key].join("-")) : null;
}

export function toolbarShortcut(app: App, buttonId: string, groups: Record<ShortcutGroup, boolean>): string | null {
	const source = SOURCES[buttonId];
	if (!source) return null;
	const [primary, ...rest] = source.commands;
	return (
		(primary ? commandHotkey(app, primary) : null) ??
		(source.builtIn ? builtInShortcut(source.builtIn, groups) : null) ??
		rest.map((id) => commandHotkey(app, id)).find((k) => k !== null) ??
		null
	);
}
