# Changelog

## 0.4.1

- Fix: a background color on underlined or colored text did not show. Obsidian's live preview does not draw a highlight (`==🟠text==`) around HTML such as `<u>`, so Blockwise now uses a span with the same theme color there. Underline, text color and background combine in any order.
- Highlights that already contain HTML, such as `==🟠<u>text</u>==`, are repaired when the line is formatted or colored again.

## 0.4.0

- Empty lines: click an empty line and the `+` and `⋮⋮` handles appear next to it, as in Notion. `+` on an empty line opens the slash menu on that line instead of adding another one.
- A faint "Type / to insert a block" hint on the cursor's empty line. It is never written into the note, and can be turned off in settings.
- Toolbar tooltips show each button's keyboard shortcut, read from what is really assigned (your hotkeys, Obsidian's defaults or Blockwise's shortcuts).
- Fix: after a fast click or double-click, the selection toolbar sometimes stayed hidden.
- README: screenshots of the main features.

## 0.3.1

- Fix: in a narrow pane (a split, or a wide sidebar next to the note) the `+` and `⋮⋮` handles covered the start of the text. Blockwise now adds just enough left padding for them when Obsidian's margin is too small; wider panes are unchanged.
- Block handles no longer appear in canvas cards, hover previews and embedded notes.

## 0.3.0

- Text color: color selected text, or every line of a block, with the theme's colors (gray, red, orange, yellow, green, cyan, blue, purple, pink). Stored as `<span style="color: var(--color-…)">`.
- Background color: Obsidian's own colored highlights (`==🔴text==`) for selected text or a whole block. Needs Obsidian 1.15 or later.
- Color button in the selection toolbar and a *Color* submenu in the block menu.

## 0.2.0

- Block handles: hover over a block to see `+` and `⋮⋮` in the left margin. `+` adds a block below (Alt-click: above) and opens the slash menu.
- Block menu: click `⋮⋮` to turn the block into another type, duplicate, move or delete it.
- Drag and drop: drag `⋮⋮` to move a block anywhere in the note. List items move with their nested items; callouts, code blocks and tables move as one piece.
- Selection toolbar: select text to change the block type or apply bold, italic, underline, strikethrough, inline code, highlight or a link.
- Tables now count as one block for moving, duplicating and deleting.
- Settings to turn the selection toolbar and block handles on or off. Both are desktop only.

## 0.1.0

First release.

- Slash menu (`/`) with headings, lists, to-dos, quote, callout, toggle, code, divider, table, math block, link, embed and today's date.
- Turn into: change any block to another type and keep its text, from the command palette, the editor menu or Notion-style shortcuts.
- Underline (`<u>…</u>`), highlight and strikethrough shortcuts; inline code command.
- New line below or above without splitting the line; lists, to-dos and quotes continue.
- Duplicate a block, and move blocks up and down with their nested list items.
- Settings to turn the slash menu and each shortcut group on or off, and to choose the callout type and date format.
