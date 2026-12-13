# Search & Open

Search your vault with Obsidian's own search in a floating modal, then open the match you want. A preview pane lets you check a result before opening it.

![Search & Open: results on the left, a preview of the selected note on the right](media/screenshot.png)

## Usage

1. **Two commands**:
    - `Search Obsidian globally`: opens an empty search;
    - `Search Obsidian globally (with last state)`: reopens with the last query and the cursor where you left it, for 30 seconds after each search.
2. **When the cursor is in the search box**:
    - Use the up and down arrow keys (or Ctrl+N and Ctrl+P) to move between results; after a short pause (150 ms) the selected result is previewed on the right;
    - Press Ctrl+Down (Cmd+Down on macOS) to jump to the next file, and Ctrl+Up (Cmd+Up) to go back to the current file's name, then to the files before it;
    - With a result selected, hold Shift and press up or down to expand the results above or below it; on a file name, collapse the results under it;
    - With a result selected:
        - Press Enter to open the file and close the popup;
        - Press Ctrl+Enter (Cmd+Enter on macOS) to open the file in a new tab and keep the popup open;
        - Press Ctrl+Shift+Alt+Enter to open the file in a new window and close the popup;
    - Press Tab to preview the selected result straight away, and Shift+Tab to close the preview;
    - While a file is previewed, press Ctrl+G to jump from the search box into the preview, or from the preview back to the search box;
    - On a match line, press Tab again to jump into its preview, and Ctrl+Tab to come back to the search box.
3. **Mouse**:
    - While a file is previewed, clicking another result switches the preview instead of closing the popup; Alt+click opens the file and closes the popup;
    - With no preview, clicking a result closes the popup and navigates to the file, as in Obsidian's own search.
4. **`obsidian://fs?query=xxxxxx`** opens the popup with that query, so you can start a search from outside Obsidian.
5. Clicking a link inside the preview replaces the previewed file.

> **Looking for a full-featured floating search?** Use [Floating Search](https://github.com/Quorafind/Obsidian-Float-Search) by Boninall (Quorafind), the plugin this one is derived from. It has a quick switcher, saved searches, filters and more views. Search & Open deliberately does much less.

## Settings

- **Show instructions** shows the key hints under the modal.
- Obsidian's own sort order (relevance by default), collapse, extra context, explain and match-case toggles are remembered between sessions. The query itself is never saved.

## About this plugin

Search & Open started as a fork of [Floating Search](https://github.com/Quorafind/Obsidian-Float-Search) by Boninall (Quorafind) and is now best described as a derivative, using only about 8% of the original plugin's lines (as of version 4.4.1). See [its history](docs/history.md) for how that was measured.

Compared with the original, it does one thing: search in a floating window, preview, and open the match, with the query syntax, ranking and highlighting left to Obsidian. There is no quick switcher, saved searches, filter bar or extra views, and none are planned.

## Installation

Until the plugin is available in the Community plugin store, install it with [BRAT](https://github.com/TfTHacker/obsidian42-brat):

1. Install and enable **BRAT** from **Settings → Community plugins**.
2. Open the command palette and run **BRAT: Add a beta plugin for testing**.
3. Enter `hugoh/obsidian-search-open` and confirm.
4. Enable **Search & Open** under **Settings → Community plugins**.

BRAT also keeps the plugin up to date.

> **Do not install Floating Search, or any of its forks, at the same time.** Both plugins change the same parts of Obsidian and answer `obsidian://fs` links, so running them together breaks both. Disable or uninstall the other one first.

## Recent files

Previewing is not opening. A file you only preview in the modal is not added to Obsidian's recent files (which the quick switcher uses), nor to the list of the [Recent Files](https://github.com/tgrosinger/recent-files-obsidian) plugin if you use it. A file you open with Enter, or Cmd/Ctrl+Enter, is recorded as usual.

Requires Obsidian 1.15.1 or later.

## Development

```sh
bun install
bun run build        # type-check and bundle to main.js
bun run lint         # eslint-plugin-obsidianmd
bun run test         # unit tests (bun) + regression tests (node)
bun run test:e2e     # runs the plugin in a real Obsidian (wdio-obsidian-service)
bun run test:e2e:container  # same, in a Linux container, with no window on your machine
```

## Credits and licensing

Search & Open is a derivative work and is licensed under the **GNU General Public License v3.0** (see [LICENSE](LICENSE)). Floating Search and the forks it draws on are all GPL-3.0, so their code can be combined here. [docs/history.md](docs/history.md) records where each feature came from and every fix made while merging, including features that were later removed.

| Source | What this plugin took from it | License |
|---|---|---|
| [Quorafind/Obsidian-Float-Search](https://github.com/Quorafind/Obsidian-Float-Search) (Boninall) and its contributors | The original plugin: the floating modal, the embedded search view and preview, the keyboard navigation and the `obsidian://fs` handler | GPL-3.0 |
| [AiurArtanis/Obsidian-Float-Search-Window](https://github.com/AiurArtanis/Obsidian-Float-Search-Window) | The composition (IME) guard, the typed message table, preview and file-opening lifecycle fixes, and the regression test harness | GPL-3.0 |
| [Peingxious/Obsidian-Float-Search](https://github.com/Peingxious/Obsidian-Float-Search) | Applying the patches on first use (its crash guard for highlights in embedded previews was removed with the editable preview) | GPL-3.0 |
| [nothingislost/obsidian-hover-editor](https://github.com/nothingislost/obsidian-hover-editor) | The embedded leaf implementation (`src/leafView.ts`) and the `getRoot` patch in `src/main.ts`, both reached through Floating Search | MIT |
| [pjeby/monkey-around](https://github.com/pjeby/monkey-around) | Method patching (bundled dependency) | ISC |
| [Phosphor Icons](https://phosphoricons.com) | The ribbon icon | MIT |

[smilingpoplar/Obsidian-Float-Search](https://github.com/smilingpoplar/Obsidian-Float-Search) (GPL-3.0) was reviewed; no code was taken from it. See [NOTICE](NOTICE) for the full third-party notices.
