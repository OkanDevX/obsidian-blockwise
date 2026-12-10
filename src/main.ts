import { type Editor, Platform, Plugin } from "obsidian";
import type { Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { BLOCK_TYPES } from "./blocks";
import { patchCtrlEnter } from "./ctrl-enter";
import { getEditorView } from "./editor-view";
import { buildKeymap } from "./keymap";
import { blockContentRanges, duplicateBlock, insertLine, moveBlock, toggleWrap, turnInto, type OpsOptions } from "./ops";
import { BlockwiseSettingTab, DEFAULT_SETTINGS, type BlockwiseSettings } from "./settings";
import { SlashMenu } from "./slash-menu";
import { toolbarShortcut } from "./shortcut-labels";
import { TurnIntoModal } from "./turn-into-modal";
import { blockHandles } from "./ui/block-handles";
import { addBlockColorItems, addSelectionColorItems } from "./ui/colors";
import { addSubmenu } from "./ui/menus";
import { emptyLineHint } from "./ui/empty-line-hint";
import { selectionToolbar } from "./ui/selection-toolbar";

export default class BlockwisePlugin extends Plugin {
	settings: BlockwiseSettings = { ...DEFAULT_SETTINGS };

	/** Editor extensions registered once; refilled when settings change. */
	private readonly editorExtensions: Extension[] = [];

	async onload(): Promise<void> {
		await this.loadSettings();

		this.registerEditorExtension(this.editorExtensions);
		this.refreshEditorExtensions();
		this.registerEditorSuggest(new SlashMenu(this));
		this.addSettingTab(new BlockwiseSettingTab(this.app, this));
		this.registerCommands();
		this.register(patchCtrlEnter(this.app, () => this.settings.blockShortcuts));

		this.registerEvent(
			this.app.workspace.on("editor-menu", (menu, editor) => {
				menu.addItem((item) =>
					item
						.setTitle("Turn into…")
						.setIcon("repeat")
						.setSection("blockwise")
						.onClick(() => this.openTurnInto(editor)),
				);
			}),
		);
	}

	opsOptions(): OpsOptions {
		return { calloutType: this.settings.calloutType };
	}

	async loadSettings(): Promise<void> {
		this.settings = { ...DEFAULT_SETTINGS, ...((await this.loadData()) as Partial<BlockwiseSettings> | null) };
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
		this.refreshEditorExtensions();
	}

	/** True when Obsidian's core "Slash commands" plugin is on, which also opens a menu on `/`. */
	coreSlashCommandsEnabled(): boolean {
		const internal = (this.app as unknown as { internalPlugins?: { getPluginById?: (id: string) => { enabled?: boolean } | null } })
			.internalPlugins;
		return internal?.getPluginById?.("slash-command")?.enabled === true;
	}

	private shortcutGroups() {
		return {
			formatting: this.settings.formattingShortcuts,
			blocks: this.settings.blockShortcuts,
			turnInto: this.settings.turnIntoShortcuts,
		};
	}

	private refreshEditorExtensions(): void {
		this.editorExtensions.length = 0;
		if (!Platform.isMobile) {
			this.editorExtensions.push(
				selectionToolbar({
					app: this.app,
					enabled: () => this.settings.selectionToolbar,
					opsOptions: () => this.opsOptions(),
					addColorItems: (menu, view) => addSelectionColorItems(menu, view),
					shortcut: (id) => toolbarShortcut(this.app, id, this.shortcutGroups()),
				}),
				blockHandles({
					enabled: () => this.settings.blockHandles,
					opsOptions: () => this.opsOptions(),
					addBlockColorItems: (menu, view, block) => {
						if (blockContentRanges(view.state.doc, block).length === 0) return;
						addSubmenu(menu, "Color", "palette", (submenu) => addBlockColorItems(submenu, view, block));
					},
				}),
			);
		}
		this.editorExtensions.push(
			emptyLineHint(() => this.settings.slashMenu && this.settings.emptyLineHint),
			buildKeymap({
				groups: this.shortcutGroups(),
				options: () => this.opsOptions(),
			}),
		);
		this.app.workspace.updateOptions();
	}

	private openTurnInto(editor: Editor): void {
		const view = getEditorView(editor);
		if (!view) return;
		new TurnIntoModal(this.app, (type) => {
			turnInto(view, type.id, this.opsOptions());
			view.focus();
		}).open();
	}

	private registerCommands(): void {
		const editorCommand = (id: string, name: string, icon: string, run: (view: EditorView) => void) =>
			this.addCommand({
				id,
				name,
				icon,
				editorCallback: (editor) => {
					const view = getEditorView(editor);
					if (view) run(view);
				},
			});

		this.addCommand({
			id: "turn-into",
			name: "Turn into…",
			icon: "repeat",
			editorCallback: (editor) => this.openTurnInto(editor),
		});
		for (const type of BLOCK_TYPES) {
			editorCommand(`turn-into-${type.id}`, `Turn into ${type.name.toLowerCase()}`, type.icon, (view) =>
				turnInto(view, type.id, this.opsOptions()),
			);
		}

		editorCommand("toggle-underline", "Toggle underline", "underline", (v) => toggleWrap(v, "<u>", "</u>"));
		editorCommand("toggle-highlight", "Toggle highlight", "highlighter", (v) => toggleWrap(v, "==", "=="));
		editorCommand("toggle-strikethrough", "Toggle strikethrough", "strikethrough", (v) => toggleWrap(v, "~~", "~~"));
		editorCommand("toggle-inline-code", "Toggle inline code", "code", (v) => toggleWrap(v, "`", "`"));

		editorCommand("insert-line-below", "Insert line below", "arrow-down-to-line", (v) => insertLine(v, true));
		editorCommand("insert-line-above", "Insert line above", "arrow-up-to-line", (v) => insertLine(v, false));
		editorCommand("duplicate-block", "Duplicate block", "copy", (v) => duplicateBlock(v));
		editorCommand("move-block-up", "Move block up", "arrow-up", (v) => moveBlock(v, "up"));
		editorCommand("move-block-down", "Move block down", "arrow-down", (v) => moveBlock(v, "down"));
	}
}
