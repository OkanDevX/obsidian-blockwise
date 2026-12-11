# Blockwise

An [Obsidian](https://obsidian.md) plugin that adds **block-style editing** to the Markdown editor: a slash menu, "turn into" for any block, a toolbar for selected text, `+` and `⋮⋮` block handles with drag and drop, underline, and keyboard shortcuts to insert, duplicate and move blocks.

If you came to Obsidian from a block editor such as Notion and miss its editing comfort, Blockwise brings the parts that matter most for writing, **without changing how your notes are stored**. Every block is plain Markdown, so your notes stay readable in any editor and work with every other plugin.

![Slash menu: type / to pick a block](docs/slash-menu.png)

> **Status:** early development (0.x). Blockwise is not in Obsidian's community plugin directory yet; install it manually or with BRAT (see [Installation](#installation)).

## Features

Some of these are new to Obsidian; others already exist in Obsidian and Blockwise only gives them a keyboard shortcut. The tables below say which is which. Shortcuts are shown for Windows and Linux; see [Keyboard shortcuts](#keyboard-shortcuts) for macOS.

### New editing actions

| Feature | What Blockwise does | Obsidian without Blockwise |
| --- | --- | --- |
| [Slash menu](#slash-menu) | Type `/` to pick a block (heading, list, to-do, callout, toggle, code, table…) with icons and search. On an empty line it changes that line; on a line with text it adds the block below. | The core *Slash commands* plugin, off by default, lists every command in the app rather than blocks. |
| [Block handles](#block-handles) | Hover over a block, or click an empty line, and `+` and `⋮⋮` appear in the left margin. `+` adds a block below and opens the slash menu. `⋮⋮` opens the block menu (turn into, duplicate, move, delete); drag it to move the block anywhere in the note. | No equivalent. Blocks can only be moved by cutting and pasting, or line by line. |
| [Selection toolbar](#selection-toolbar) | Select text and a toolbar appears above it: block type, bold, italic, underline, strikethrough, inline code, highlight, link and color. | No toolbar on desktop. The formatting commands exist, but only in the command palette and the right-click menu. |
| [Text color](#colors) | Colors selected text, or a whole block from the block menu, with the theme's colors. | No text color. |
| [Background color](#colors) | Gives selected text, or every line of a block, a colored background. | Obsidian 1.15+ has colored highlights through its *Toggle red highlight*… commands, but no shortcut or menu for them, and nothing to color a whole block. |
| [Turn into](#turn-into) | Changes the block under the cursor to any other type and keeps the text, from one picker, the right-click menu or a shortcut. Works on several lines at once and converts to and from callouts, toggles and code blocks. | Separate commands for headings, lists, to-dos and quotes. Nothing converts a callout or code block back to text, or a paragraph into a toggle. |
| Underline | <kbd>Ctrl</kbd>+<kbd>U</kbd> wraps the selection, or the word at the cursor, in `<u>…</u>`. Press it again to remove it. | No underline at all: Markdown has no underline syntax, and Obsidian has no command for the `<u>` tag it can display. |
| New line below / above | <kbd>Ctrl</kbd>+<kbd>Enter</kbd> opens an empty line below without splitting the current one, wherever the cursor is. Lists, to-dos, numbered lists and quotes continue with the right marker. | No equivalent. <kbd>Enter</kbd> splits the line at the cursor. |
| Duplicate block | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> copies the current block below itself: a line, a list item with its nested items, or a whole code block or callout. | No equivalent. |
| Move block | <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd> moves the whole block: a list item moves with its nested items, a code block or callout moves as one piece. | *Move line up* / *Move line down* commands move a single line and have no default shortcut. |

### Shortcuts for actions Obsidian already has

Obsidian can already do these through its own commands, but gives them no keyboard shortcut. Blockwise adds the shortcut; the Markdown it writes is the same.

| Action | Markdown | Obsidian command | Blockwise shortcut |
| --- | --- | --- | --- |
| Highlight | `==text==` | *Toggle highlight* | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>H</kbd> |
| Strikethrough | `~~text~~` | *Toggle strikethrough* | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>X</kbd> |
| Heading 1–3 | `# `, `## `, `### ` | *Set as heading 1–3* | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>1</kbd>–<kbd>3</kbd> |
| To-do, bulleted and numbered list | `- [ ] `, `- `, `1. ` | *Toggle checkbox status*, *Toggle bullet list*, *Toggle numbered list* | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>4</kbd>–<kbd>6</kbd> |

### Everything is a command

Every action is also a command in the command palette, so you can give it a different hotkey in *Settings → Hotkeys*, and turn Blockwise's own shortcuts off in its settings.

## Keyboard shortcuts

All of Blockwise's shortcuts in one place.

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
- <kbd>Ctrl</kbd>+<kbd>E</kbd> switches between editing and reading view in Obsidian, so inline code has no default shortcut. Give Obsidian's own *Toggle code* command a hotkey if you want one.
- <kbd>Ctrl</kbd>+<kbd>Enter</kbd> still opens the link under the cursor in a new tab, as in Obsidian. Anywhere else it opens a new line below.

## Slash menu

Type `/` at the start of a line, or after a space, and keep typing to filter. <kbd>↑</kbd>/<kbd>↓</kbd> to choose, <kbd>Enter</kbd> to insert, <kbd>Esc</kbd> to close. On an empty line, a faint *Type / to insert a block* reminds you (it is not written into the note, and you can turn it off).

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

## Block handles

Move the mouse over a block and two buttons appear in the left margin, next to Obsidian's fold arrow:

![The block menu opened from the ⋮⋮ handle, with the Turn into submenu](docs/block-menu.png)

- **`+`** adds an empty line below the block and opens the [slash menu](#slash-menu). <kbd>Alt</kbd>-click adds it above.
- **`⋮⋮`** opens the block menu when you click it: *Turn into*, *Color*, *Duplicate*, *Move up*, *Move down* and *Delete*.
- **Drag `⋮⋮`** to move the block. A line shows where it will land; scroll by dragging near the top or bottom edge.

![Dragging a to-do by its handle: a line shows where it will land](docs/drag-and-drop.png)

Click an empty line and the handles appear there too, as in Notion: `+` opens the slash menu right on that line.

![An empty line with its handles and the slash menu hint](docs/empty-line.png)

A block is a paragraph, a heading, a list item with its nested items, a whole callout, quote, code block or table. The handles hide while you type and come back when you move the mouse.

In a narrow pane, where Obsidian leaves little room left of the text, Blockwise widens the left margin just enough for the handles so they never cover your text.

## Selection toolbar

Select text with the mouse or the keyboard and a toolbar appears above it:

![The selection toolbar, with a tooltip showing the strikethrough shortcut](docs/selection-toolbar.png)

- **Block type** (for example *Text* ▾): change the block with the same choices as *Turn into*.
- **Bold, italic, strikethrough, inline code, highlight, link:** run Obsidian's own formatting commands, so the result is exactly what Obsidian writes. A button is highlighted when the selection already has that format.
- **Underline:** Blockwise's `<u>…</u>` underline.
- **Color** (palette icon): text and background [colors](#colors).

Hover over a button to see its keyboard shortcut. The tooltip shows the hotkey that is really assigned: yours from *Settings → Hotkeys*, Obsidian's default, or Blockwise's own.

The toolbar stays hidden inside code blocks and while you are still dragging to select.

Block handles and the selection toolbar are desktop only: on phones and tablets, Obsidian has its own toolbar.

## Colors

Pick a color from the palette button in the [selection toolbar](#selection-toolbar), or from *Color* in the [block menu](#block-handles) to color every line of a block. Choose *Default* to remove a color.

![The color menu: text colors and background colors](docs/colors.png)

| | Colors | Stored as |
| --- | --- | --- |
| **Text color** | Gray, red, orange, yellow, green, cyan, blue, purple, pink | `<span style="color: var(--color-red)">text</span>` |
| **Background** | Red, orange, yellow, green, blue, purple | `==🔴text==`, Obsidian's own colored highlight. On underlined or colored text: `<span style="background-color: var(--highlight-background-red)">` |

Text colors use the theme's color variables, so they adapt to light and dark themes. Without Obsidian (on GitHub, for example) the text shows in its normal color. Background colors need Obsidian 1.15 or later; on older versions only text colors are offered.

Obsidian's live preview does not draw a highlight around HTML such as `<u>…</u>` or a colored span, so on such text Blockwise uses a span with the same theme color instead. Underline, text color and background then combine in any order.

Code blocks and tables are not colored.

## Settings

- **Slash menu:** turn the `/` menu on or off.
- **Hint on empty lines:** show or hide *Type / to insert a block* on the cursor's empty line.
- **Selection toolbar** and **Block handles:** turn each one on or off (desktop only).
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

## Contributing

Bug reports, ideas and pull requests are welcome. Report bugs and suggest features in [issues](https://github.com/OkanDevX/obsidian-blockwise/issues). See [CONTRIBUTING.md](CONTRIBUTING.md) for how to build the plugin and run the tests.

## License

[MIT](LICENSE)
