import { App, SuggestModal, setIcon } from "obsidian";
import { BLOCK_TYPES, type BlockType } from "./blocks";

/** Picker listing every block type, used by the "Turn into…" command and menu item. */
export class TurnIntoModal extends SuggestModal<BlockType> {
	constructor(
		app: App,
		private readonly onChoose: (type: BlockType) => void,
	) {
		super(app);
		this.setPlaceholder("Turn into…");
		this.setInstructions([
			{ command: "↑↓", purpose: "to navigate" },
			{ command: "↵", purpose: "to change the block" },
			{ command: "esc", purpose: "to dismiss" },
		]);
	}

	getSuggestions(query: string): BlockType[] {
		const q = query.toLowerCase().trim();
		if (!q) return BLOCK_TYPES;
		return BLOCK_TYPES.filter(
			(t) => t.name.toLowerCase().includes(q) || t.id.includes(q) || t.aliases.some((a) => a.toLowerCase().startsWith(q)),
		);
	}

	renderSuggestion(type: BlockType, el: HTMLElement): void {
		el.addClass("blockwise-slash-item");
		setIcon(el.createDiv({ cls: "blockwise-slash-icon" }), type.icon);
		const text = el.createDiv({ cls: "blockwise-slash-text" });
		text.createDiv({ cls: "blockwise-slash-name", text: type.name });
		text.createDiv({ cls: "blockwise-slash-description", text: type.description });
	}

	onChooseSuggestion(type: BlockType): void {
		this.onChoose(type);
	}
}
