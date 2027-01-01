# Search & Open

Search your [Obsidian](https://obsidian.md) vault in a floating window, preview the matches, and open the one you want.

It uses Obsidian's own search, so the query syntax, ranking and options are the ones you know. Looking around changes nothing: until you open a file, your tabs, recent files and closed-tab history stay as they were.

![The search window: results on the left, a preview of the selected match on the right](media/screenshot.png)

## Use

Two commands, and an icon in the ribbon:

- **Search** opens an empty search.
- **Reopen the last search** brings back the last query, for 30 seconds after you close it.

| Key | |
|---|---|
| ↑ ↓, or Ctrl+P and Ctrl+N | Select a result; it is previewed after a moment |
| Ctrl+↑ ↓ (⌘ on macOS) | Select a file, skipping its matches |
| Shift+↑ ↓ | On a file, hide or show its matches; on a match, show more text before or after it |
| Enter | Open |
| Ctrl+Enter (⌘ on macOS) | Open in a new tab and keep searching |
| Tab | Preview now; again to go into the preview |
| Shift+Tab | Close the preview |
| Ctrl+G | Go into the preview, and back |

Clicking a result opens it, or previews it if a preview is open; Alt+click always opens it. You can also drag results into the workspace. Links in the preview open in the preview.

The preview is for reading only: tasks, properties and canvases in it cannot be changed.

On mobile, tapping a result opens it. The keys and the preview work with a hardware keyboard.

## Settings

**Show key hints** lists the keys under the search. Sort order and the other search options are remembered; what you searched for is never saved by this plugin.

## Install

Requires Obsidian 1.16.2 or later. Until it is in the community directory, install it with [BRAT](https://github.com/TfTHacker/obsidian42-brat): add the beta plugin `hugoh/obsidian-search-open`.

## Credits

The idea comes from [Floating Search](https://github.com/Quorafind/Obsidian-Float-Search) by Boninall (Quorafind), which does much more: a quick switcher, saved searches, filters and other views. Versions of this plugin before 0.5.0 were derived from its code; 0.5.0 is a rewrite.

[GPL-3.0](LICENSE)
