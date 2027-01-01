import "obsidian";
import type { TFile, View } from "obsidian";
import type { Range } from "./match-marker";

/** The undocumented parts of Obsidian this plugin relies on, and nothing else. */
declare module "obsidian" {
  interface App {
    viewRegistry: { getTypeByExtension(extension: string): string | undefined };
  }

  /** A row of the search results: a file, or a match inside one. */
  interface SearchRow {
    el: HTMLElement;
    /** Set on file rows only. */
    file?: TFile;
    result?: { content?: Range[]; properties?: unknown[] };
    setCollapse?(collapsed: boolean, animate: boolean): void;
    vChildren?: { children: SearchRow[] };
    /** Set on match rows: the file row above. */
    parentDom?: SearchRow;
    content?: string;
    matches?: unknown[];
    /** Adds what the file's view needs to find the match, such as a canvas card. */
    mutateEState?(state: Record<string, unknown>): void;
    showMoreBefore?(): void;
    showMoreAfter?(): void;
  }

  interface SearchView extends View {
    searchComponent: { inputEl: HTMLInputElement };
    dom: {
      focusedItem: SearchRow | null;
      /** The file rows, in the order shown. */
      vChildren: { children: SearchRow[] };
      setFocusedItem(row: SearchRow | null): void;
      changeFocusedItem(direction: "forwards" | "backwards"): void;
      resultDomLookup: Map<TFile, SearchRow>;
    };
  }

  interface CanvasView extends View {
    canvas: { setReadonly(readonly: boolean): void };
  }
}
