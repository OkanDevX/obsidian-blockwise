import { Menu } from "obsidian";
import { BLOCK_TYPES, type BlockTypeId } from "../blocks";

/**
 * Adds an item with a submenu. Obsidian supports submenus but leaves them out
 * of its type definitions, so this falls back to listing the items in the
 * menu itself when they are not available.
 */
export function addSubmenu(menu: Menu, title: string, icon: string, build: (submenu: Menu) => void): void {
	let submenu: Menu | null = null;
	menu.addItem((item) => {
		item.setTitle(title).setIcon(icon);
		const setSubmenu = (item as unknown as { setSubmenu?: () => Menu }).setSubmenu;
		if (typeof setSubmenu === "function") submenu = setSubmenu.call(item);
		else item.setDisabled(true);
	});
	if (submenu) {
		build(submenu);
	} else {
		build(menu);
		menu.addSeparator();
	}
}

/** One item per block type, with the current one checked. */
export function addTurnIntoItems(menu: Menu, current: BlockTypeId | null, onChoose: (type: BlockTypeId) => void): void {
	for (const type of BLOCK_TYPES) {
		menu.addItem((item) =>
			item
				.setTitle(type.name)
				.setIcon(type.icon)
				.setChecked(type.id === current)
				.onClick(() => onChoose(type.id)),
		);
	}
}
