import type { App, SearchRow, SearchView } from "obsidian";
import { BareLeaf } from "./bare-leaf";
import type { Range } from "./match-marker";
import type { Result } from "./result";
import { pickOptions, type SearchOptions } from "./settings";

interface Caret {
  start: number;
  end: number;
}

export interface Query {
  text: string;
  caret?: Caret;
}

/** Thrown when Obsidian's own search is turned off. */
export class SearchUnavailable extends Error {}

const isRange = (value: unknown): value is Range =>
  Array.isArray(value) && value.length >= 2 && value.every(Number.isInteger);

function resultOf(row: SearchRow | null | undefined): Result | undefined {
  if (!row) return undefined;
  if (row.file) {
    const { content = [], properties } = row.result ?? {};
    return {
      id: row,
      file: row.file,
      openAt: {
        match: { content: row.content, matches: content },
        propertyMatches: properties,
      },
    };
  }
  const file = row.parentDom?.file;
  if (!file) return undefined;
  const ranges = row.matches?.filter(isRange) ?? [];
  if (row.content === undefined || ranges.length === 0) {
    return { id: row, file, openAt: { propertyMatches: row.matches } };
  }
  const at = { match: { content: row.content, matches: row.matches } };
  row.mutateEState?.(at);
  return {
    id: row,
    file,
    match: { content: row.content, ranges },
    previewAt: at,
    openAt: at,
  };
}

/** Obsidian's search view, outside the workspace. */
export class SearchPane {
  private readonly leaf: BareLeaf;
  private quiet = false;

  constructor(
    app: App,
    private readonly el: HTMLElement,
  ) {
    this.leaf = new BareLeaf(app);
    // Obsidian opens its operator menu whenever the search box gets focus.
    el.addEventListener(
      "focus",
      (event) => {
        if (this.quiet) event.stopImmediatePropagation();
      },
      { capture: true },
    );
  }

  async open(options: SearchOptions, query: Query): Promise<void> {
    await this.leaf.showView("search", { ...options, query: query.text });
    if (typeof this.view.dom?.changeFocusedItem !== "function") {
      throw new SearchUnavailable();
    }
    this.leaf.mount(this.el);
    if (query.caret) {
      this.input.setSelectionRange(query.caret.start, query.caret.end);
    }
  }

  get input(): HTMLInputElement {
    return this.view.searchComponent.inputEl;
  }

  get options(): SearchOptions {
    return pickOptions(this.view.getState());
  }

  get query(): Query {
    const { value, selectionStart, selectionEnd } = this.input;
    return {
      text: value,
      caret: {
        start: selectionStart ?? value.length,
        end: selectionEnd ?? value.length,
      },
    };
  }

  get selected(): Result | undefined {
    return resultOf(this.view.dom.focusedItem);
  }

  focus(): void {
    this.quiet = true;
    this.input.focus({ preventScroll: true });
    this.quiet = false;
  }

  /** Skips rows that are not results; stays put if there is none further on. */
  move(by: 1 | -1): void {
    const { dom } = this.view;
    const start = dom.focusedItem;
    let last: SearchRow | null;
    do {
      last = dom.focusedItem;
      dom.changeFocusedItem(by === 1 ? "forwards" : "backwards");
      if (this.selected) return;
    } while (dom.focusedItem !== last);
    dom.setFocusedItem(start);
  }

  /** Up from a match goes to its own file. */
  moveFile(by: 1 | -1): void {
    const { dom } = this.view;
    const files = dom.vChildren.children;
    const row = dom.focusedItem;
    const own = files.findIndex(
      (file) => file === row || file === row?.parentDom,
    );
    const inMatch = own !== -1 && files[own] !== row;
    const target = files[inMatch && by === -1 ? own : own + by];
    if (target) dom.setFocusedItem(target);
  }

  /** On a file, shows or hides its matches; on a match, shows more text around it. */
  unfold(by: 1 | -1): void {
    const row = this.view.dom.focusedItem;
    if (row?.file) row.setCollapse?.(by === -1, true);
    else if (by === 1) row?.showMoreAfter?.();
    else row?.showMoreBefore?.();
  }

  /** Selects the result `target` is part of, unless it is one of a row's buttons. */
  select(target: Element): Result | undefined {
    if (target.closest(".tree-item-icon, .search-result-hover-button")) {
      return undefined;
    }
    const { dom } = this.view;
    for (const file of dom.resultDomLookup.values()) {
      if (!file.el.contains(target)) continue;
      const match = file.vChildren?.children.find((row) =>
        row.el.contains(target),
      );
      const row =
        match ??
        (target.closest(".search-result-file-title") ? file : undefined);
      if (row) dom.setFocusedItem(row);
      return resultOf(row);
    }
    return undefined;
  }

  async dispose(): Promise<void> {
    await this.leaf.dispose();
  }

  private get view(): SearchView {
    return this.leaf.view as SearchView;
  }
}
