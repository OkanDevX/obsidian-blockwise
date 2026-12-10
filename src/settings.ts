import { App, PluginSettingTab, Setting } from "obsidian";
import type BlockwisePlugin from "./main";
import { describeShortcuts } from "./keymap";

export interface BlockwiseSettings {
	slashMenu: boolean;
	formattingShortcuts: boolean;
	blockShortcuts: boolean;
	turnIntoShortcuts: boolean;
	/** Callout type used by the "Callout" and "Toggle" blocks. */
	calloutType: string;
	/** Moment.js format for the "Today's date" slash item. */
	dateFormat: string;
}

export const DEFAULT_SETTINGS: BlockwiseSettings = {
	slashMenu: true,
	formattingShortcuts: true,
	blockShortcuts: true,
	turnIntoShortcuts: true,
	calloutType: "note",
	dateFormat: "YYYY-MM-DD",
};

export class BlockwiseSettingTab extends PluginSettingTab {
	constructor(app: App, private readonly plugin: BlockwisePlugin) {
		super(app, plugin);
	}

	display(): void {
		const { containerEl } = this;
		const settings = this.plugin.settings;
		const save = async () => {
			await this.plugin.saveSettings();
		};
		containerEl.empty();

		new Setting(containerEl)
			.setName("Slash menu")
			.setDesc("Type / at the start of a line or after a space to insert or change a block.")
			.addToggle((t) =>
				t.setValue(settings.slashMenu).onChange(async (v) => {
					settings.slashMenu = v;
					await save();
				}),
			);

		if (this.plugin.coreSlashCommandsEnabled()) {
			containerEl.createDiv({
				cls: "blockwise-setting-warning",
				text: "Obsidian's core \"Slash commands\" plugin is also turned on, so typing / opens two menus. Turn one of them off.",
			});
		}

		new Setting(containerEl).setName("Keyboard shortcuts").setHeading();
		containerEl.createEl("p", {
			cls: "setting-item-description",
			text: "These shortcuts work while you type in a note. Every action is also a command, so you can give it a different hotkey in Settings → Hotkeys and turn the group off here.",
		});

		const groups: { key: "formattingShortcuts" | "blockShortcuts" | "turnIntoShortcuts"; name: string; group: "formatting" | "blocks" | "turnInto" }[] = [
			{ key: "formattingShortcuts", name: "Formatting", group: "formatting" },
			{ key: "blockShortcuts", name: "Insert, duplicate and move blocks", group: "blocks" },
			{ key: "turnIntoShortcuts", name: "Turn into", group: "turnInto" },
		];
		for (const { key, name, group } of groups) {
			const setting = new Setting(containerEl).setName(name).addToggle((t) =>
				t.setValue(settings[key]).onChange(async (v) => {
					settings[key] = v;
					await save();
				}),
			);
			const list = setting.descEl.createEl("ul", { cls: "blockwise-shortcut-list" });
			for (const { keys, label } of describeShortcuts(group)) {
				const li = list.createEl("li");
				li.createEl("kbd", { text: keys });
				li.appendText(` ${label}`);
			}
		}

		new Setting(containerEl).setName("Blocks").setHeading();

		new Setting(containerEl)
			.setName("Callout type")
			.setDesc("Type used for new callouts and toggles, for example note, info or tip.")
			.addText((t) =>
				t
					.setPlaceholder(DEFAULT_SETTINGS.calloutType)
					.setValue(settings.calloutType)
					.onChange(async (v) => {
						settings.calloutType = v.trim() || DEFAULT_SETTINGS.calloutType;
						await save();
					}),
			);

		new Setting(containerEl)
			.setName("Date format")
			.setDesc("Format of the date inserted by the \"Today\" slash item (Moment.js syntax).")
			.addMomentFormat((t) =>
				t
					.setDefaultFormat(DEFAULT_SETTINGS.dateFormat)
					.setValue(settings.dateFormat)
					.onChange(async (v) => {
						settings.dateFormat = v || DEFAULT_SETTINGS.dateFormat;
						await save();
					}),
			);
	}
}
