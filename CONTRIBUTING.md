# Contributing to Blockwise

Thanks for helping. Bug reports, ideas and pull requests are all welcome.

## Reporting a bug

Open an [issue](https://github.com/OkanDevX/obsidian-blockwise/issues/new/choose) and include:

- your Obsidian version, operating system and Blockwise version,
- the Markdown you started with, where the cursor or selection was, and what you pressed,
- what you expected and what happened instead.

Editing bugs are much easier to fix with the exact Markdown text, so paste it in a code block.

## Development setup

You need [Node.js](https://nodejs.org) 18 or later.

```sh
git clone https://github.com/OkanDevX/obsidian-blockwise.git
cd obsidian-blockwise
npm install
```

### Build into a test vault

Use a separate vault for development, not your main one. Point `OBSIDIAN_PLUGIN_DIR` at the plugin folder inside it and the build copies `main.js`, `manifest.json` and `styles.css` there:

```sh
# macOS / Linux
OBSIDIAN_PLUGIN_DIR="/path/to/test-vault/.obsidian/plugins/blockwise" npm run dev
```

```powershell
# Windows PowerShell
$env:OBSIDIAN_PLUGIN_DIR = "C:\path\to\test-vault\.obsidian\plugins\blockwise"; npm run dev
```

`npm run dev` rebuilds on every change. Reload the plugin in Obsidian to see it (turn it off and on, or install the [Hot Reload](https://github.com/pjeby/hot-reload) plugin).

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Build in watch mode with source maps |
| `npm run build` | Type-check and build a minified `main.js` |
| `npm test` | Run the editor operation tests |
| `npm run typecheck` | Type-check only |

## Project layout

| Path | Contents |
| --- | --- |
| `src/main.ts` | Plugin entry point: commands, settings, menus |
| `src/blocks.ts` | Block types and Markdown line parsing (lists, headings, quotes, callouts, code fences) |
| `src/ops.ts` | Editor operations: turn into, insert, duplicate, move, inline formatting |
| `src/keymap.ts` | Built-in keyboard shortcuts |
| `src/slash-menu.ts` | The `/` menu |
| `src/turn-into-modal.ts` | The "Turn into…" picker |
| `src/settings.ts` | Settings and the settings tab |
| `src/ctrl-enter.ts` | Lets <kbd>Ctrl</kbd>+<kbd>Enter</kbd> insert a line when the cursor is not on a link |
| `src/ui/selection-toolbar.ts` | Toolbar above selected text |
| `src/ui/block-handles.ts` | `+` and `⋮⋮` handles, block menu, drag and drop |
| `src/ui/colors.ts` | Text and background colors |
| `src/ui/empty-line-hint.ts` | "Type / to insert a block" hint on empty lines |
| `src/ui/note-view.ts` | Tells note tabs apart from canvas cards, previews and embeds |
| `src/shortcut-labels.ts` | Keyboard shortcuts shown in toolbar tooltips |
| `src/ui/menus.ts` | Shared menu helpers |
| `test/ops.test.ts` | Tests for the editor operations |

The operations in `src/ops.ts` are plain [CodeMirror 6](https://codemirror.net) commands: they take an `EditorView`, make one transaction (one undo step) and return `true`. They do not import Obsidian, so the tests run in Node without it.

## Guidelines

- **Notes stay plain Markdown.** Never store anything a Markdown editor or another Obsidian plugin would not understand.
- **Do not take Obsidian's default hotkeys.** Obsidian's hotkeys run before editor shortcuts, so a clashing shortcut would silently not work. Every action must also be available as a command.
- **One undo step per action.** Each operation dispatches a single transaction.
- **Add a test** in `test/ops.test.ts` for every bug fix and every new operation.
- **English** for code, comments, commit messages and documentation.
- Run `npm run build` and `npm test` before opening a pull request.

## Releasing (maintainers)

1. Add the changes to `CHANGELOG.md` under a heading for the new version.
2. Run `npm version patch` (or `minor`). This updates `package.json`, `manifest.json` and `versions.json`, commits and tags.
3. Push with tags: `git push --follow-tags`. The release workflow builds the plugin and publishes a GitHub release with `main.js`, `manifest.json` and `styles.css`.
