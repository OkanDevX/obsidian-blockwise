# Blockwise

An [Obsidian](https://obsidian.md) plugin that adds **block-style editing** to the Markdown editor: a slash menu, "turn into" for any block, underline, and keyboard shortcuts to insert, duplicate and move blocks.

If you came to Obsidian from a block editor such as Notion and miss its editing comfort, Blockwise brings the parts that matter most for writing, **without changing how your notes are stored**. Every block is plain Markdown, so your notes stay readable in any editor and work with every other plugin.

> **Status:** early development (0.x). Blockwise is not in Obsidian's community plugin directory yet; install it manually or with BRAT (see [Installation](#installation)).

## Features

- **Slash menu:** type `/` to insert a heading, list, to-do, quote, callout, toggle, code block, divider, table, math block, link, embed or today's date.
- **Turn into:** change any block to another type and keep its text. A paragraph becomes a heading, a bulleted list becomes a to-do list, a callout becomes plain text, and so on.
- **Underline:** <kbd>Ctrl</kbd>+<kbd>U</kbd>, stored as `<u>text</u>`, which Obsidian renders in live preview and reading view.
- **Highlight and strikethrough** shortcuts.
- **New line below or above** without splitting the current line. Lists, to-dos, numbered lists and quotes continue automatically.
- **Duplicate** a block, and **move** blocks up and down. List items move with their nested children; code blocks and callouts move as one piece.
- **Everything is a command**, so you can rebind any shortcut in *Settings → Hotkeys* and turn the built-in shortcuts off.

## Keyboard shortcuts

On macOS, <kbd>Ctrl</kbd> is <kbd>⌘</kbd>.

| Action | Windows / Linux | macOS |
| --- | --- | --- |
| Underline | <kbd>Ctrl</kbd>+<kbd>U</kbd> | <kbd>⌘</kbd><kbd>U</kbd> |
| Highlight | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>H</kbd> | <kbd>⌘</kbd><kbd>⇧</kbd><kbd>H</kbd> |
| Strikethrough | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>X</kbd> | <kbd>⌘</kbd><kbd>⇧</kbd><kbd>X</kbd> |
| New line below | <kbd>Ctrl</kbd>+<kbd>Enter</kbd> | <kbd>⌘</kbd><kbd>↩</kbd> |
| New line above | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Enter</kbd> | <kbd>⌘</kbd><kbd>⇧</kbd><kbd>↩</kbd> |
| Duplicate block | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> | <kbd>⌘</kbd><kbd>⇧</kbd><kbd>D</kbd> |
| Move block up / down | <kbd>Alt</kbd>+<kbd>↑</kbd> / <kbd>↓</kbd> | <kbd>⌥</kbd><kbd>↑</kbd> / <kbd>↓</kbd> |
| Turn into text | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>0</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>0</kbd> |
| Turn into heading 1 / 2 / 3 | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd> |
| Turn into to-do list | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>4</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>4</kbd> |
| Turn into bulleted list | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>5</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>5</kbd> |
| Turn into numbered list | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>6</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>6</kbd> |
| Turn into toggle | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>7</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>7</kbd> |
| Turn into code block | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>8</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>8</kbd> |

The "turn into" numbers follow Notion's layout.

**Why some keys differ from Notion:** Obsidian's own hotkeys always take priority over plugin shortcuts in the editor, so Blockwise only uses keys that Obsidian leaves free by default.

- <kbd>Ctrl</kbd>+<kbd>D</kbd> deletes the current line in Obsidian, so duplicate is <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd>. If you prefer <kbd>Ctrl</kbd>+<kbd>D</kbd>, remove the hotkey from Obsidian's *Delete paragraph* command and assign it to *Blockwise: Duplicate block*.
- <kbd>Ctrl</kbd>+<kbd>E</kbd> switches between editing and reading view in Obsidian, so inline code has no default shortcut. Use the *Toggle inline code* command or assign a hotkey to it.
- <kbd>Ctrl</kbd>+<kbd>Enter</kbd> still opens the link under the cursor in a new tab, as in Obsidian. Anywhere else it opens a new line below.

## Slash menu

Type `/` at the start of a line, or after a space, and keep typing to filter. <kbd>↑</kbd>/<kbd>↓</kbd> to choose, <kbd>Enter</kbd> to insert, <kbd>Esc</kbd> to close.

| Item | Search words | Result |
| --- | --- | --- |
| Text | `text`, `paragraph` | Plain paragraph |
| Heading 1–4 | `h1` … `h4`, `heading` | `# ` … `#### ` |
| Bulleted list | `bullet`, `ul` | `- ` |
| Numbered list | `number`, `ol` | `1. ` |
| To-do list | `todo`, `task`, `checkbox` | `- [ ] ` |
| Quote | `quote` | `> ` |
| Callout | `callout`, `note`, `info` | `> [!note]` |
| Toggle | `toggle`, `fold`, `collapse` | Collapsed callout `> [!note]- ` |
| Code | `code`, `fence` | Fenced code block |
| Divider | `divider`, `hr` | `---` |
| Table | `table` | Two-column Markdown table |
| Math block | `math`, `latex` | `$$ … $$` |
| Link to note | `link`, `page` | `[[ ]]` |
| Embed note | `embed`, `image` | `![[ ]]` |
| Today | `today`, `date` | Today's date (format in settings) |

Choosing a block type on an **empty line** changes that line, like in Notion. On a line **with text**, the new block opens on the line below, so nothing you wrote is lost. Inside a callout, the new line stays inside the callout.

The slash menu stays out of the way in code blocks, in frontmatter and in the middle of words and paths such as `a/b`.

## Turn into

Run **Turn into…** from the command palette or the editor's right-click menu, pick a type, and the block under the cursor (or every block in the selection) changes. You can also use the shortcuts above or the separate *Turn into heading 1*, *Turn into to-do list*… commands.

How blocks are converted:

| From | To | Result |
| --- | --- | --- |
| Paragraph, heading, list item, to-do | Any line type | Only the line's marker changes. List indentation is kept. |
| Several selected lines | Numbered list | Numbered `1.`, `2.`, `3.` … |
| Anything | Callout | Wrapped in `> [!note]`, each line quoted |
| Anything | Toggle | The first line becomes the title of a collapsed callout, the rest its content |
| Anything | Code | Wrapped in a ```` ``` ```` fence |
| Code block | Anything | The fences are removed and every line converted |
| Callout's first line, or a quote | Any type | The whole callout or quote is unwrapped and converted |
| A line inside a callout | Line types | Only that line changes; it stays inside the callout |

## Settings

- **Slash menu:** turn the `/` menu on or off.
- **Keyboard shortcuts:** turn the formatting, block and "turn into" shortcut groups on or off separately.
- **Callout type:** the type used for new callouts and toggles (default `note`).
- **Date format:** format for the *Today* item, in [Moment.js](https://momentjs.com/docs/#/displaying/format/) syntax (default `YYYY-MM-DD`).

Obsidian has a core plugin called **Slash commands** that also opens on `/`. It is off by default; if you have turned it on, turn it off (or turn off Blockwise's slash menu) so only one menu appears. The settings tab warns you when both are on.

## Installation

Blockwise is not in the community plugin directory yet.

### With BRAT

1. Install [BRAT](https://github.com/TfTHacker/obsidian42-brat) from Obsidian's community plugins.
2. Run **BRAT: Add a beta plugin for testing** and enter `OkanDevX/obsidian-blockwise`.
3. Turn on **Blockwise** in *Settings → Community plugins*.

### Manually

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/OkanDevX/obsidian-blockwise/releases/latest).
2. Put them in `<your vault>/.obsidian/plugins/blockwise/`.
3. Reload Obsidian and turn on **Blockwise** in *Settings → Community plugins*.

## Roadmap

- [x] **0.1:** slash menu, turn into, underline / highlight / strikethrough, new line below and above, duplicate and move blocks.
- [ ] **0.2:** floating toolbar when you select text; `+` and `⋮⋮` block handles in the margin with a block menu.
- [ ] **0.3:** drag and drop blocks; text and background colors.

Ideas and feedback are welcome in [issues](https://github.com/OkanDevX/obsidian-blockwise/issues).

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to build the plugin and run the tests.

## License

[MIT](LICENSE)
