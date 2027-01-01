import { Keymap, Modal, Notice, Platform } from "obsidian";
import { actionFor } from "./keys";
import type SearchOpenPlugin from "./main";
import { PreviewPane } from "./preview-pane";
import type { Result } from "./result";
import { type Query, SearchPane, SearchUnavailable } from "./search-pane";
import { type Effect, type Event, initial, update } from "./session";
import type { SearchOptions } from "./settings";
import { onTap } from "./tap";

const PREVIEW_DELAY_MS = 150;

/** Clear and match case, which change the results without an `input` event. */
const QUERY_BUTTONS =
  ".search-input-container :is(.search-input-clear-button, .clickable-icon)";

const MOD = Platform.isMacOS ? "⌘" : "Ctrl+";
const HINTS = [
  ["↑ ↓", "select"],
  [`${MOD}↑ ↓`, "select file"],
  ["Shift+↑ ↓", "less or more"],
  ["Enter", "open"],
  [`${MOD}Enter`, "open in new tab"],
  ["Tab", "preview"],
  ["Shift+Tab", "close preview"],
  ["Ctrl+G", "go to preview and back"],
  ["Alt+click", "open while previewing"],
] as const;

export class SearchModal extends Modal {
  private session = initial<Result>();
  private readonly search: SearchPane;
  private readonly preview: PreviewPane;
  private readonly searchEl: HTMLElement;
  private delay: number | undefined;
  private openedTab = false;

  constructor(
    private readonly plugin: SearchOpenPlugin,
    private readonly query: Query,
    private readonly remember: (options: SearchOptions, query: Query) => void,
  ) {
    super(plugin.app);
    this.modalEl.addClass("search-open");
    this.searchEl = this.contentEl.createDiv("search-open-results");
    const previewEl = this.contentEl.createDiv("search-open-preview");
    if (plugin.settings.showKeyHints && !Platform.isMobile) this.addHints();

    // Before the preview adds its guard, which would stop the keys that leave it.
    this.listen(previewEl);
    this.search = new SearchPane(this.app, this.searchEl);
    this.preview = new PreviewPane(this.app, previewEl, (result) =>
      this.dispatch({ type: "linkFollowed", result }),
    );
  }

  override async onOpen(): Promise<void> {
    try {
      await this.search.open(this.plugin.settings.searchOptions, this.query);
    } catch (error) {
      this.report(
        error,
        error instanceof SearchUnavailable
          ? "Turn on Search in Obsidian's core plugins to use Search & Open."
          : undefined,
      );
      this.close();
      return;
    }
    if (this.session.phase === "closed") return;
    this.search.input.addEventListener("keydown", (event) => this.onKey(event));
    this.search.input.addEventListener("input", () =>
      this.dispatch({ type: "queryEdited" }),
    );
    this.dispatch({ type: "ready" });
  }

  /** Not `onClose`, which waits for the closing animation. */
  override close(): void {
    const { phase } = this.session;
    if (phase !== "closed") {
      this.attempt(() => {
        if (phase === "ready")
          this.remember(this.search.options, this.search.query);
      });
      this.dispatch({ type: "closed" });
    }
    super.close();
    const { workspace } = this.app;
    const leaf = this.openedTab && workspace.getMostRecentLeaf();
    if (leaf) workspace.setActiveLeaf(leaf, { focus: true });
    this.openedTab = false;
  }

  override onClose(): void {
    this.search.dispose().catch((error: unknown) => this.report(error));
  }

  private listen(previewEl: HTMLElement): void {
    const { contentEl, searchEl } = this;

    for (const type of ["click", "auxclick"] as const) {
      searchEl.addEventListener(type, (event) => this.onClick(event), {
        capture: true,
      });
    }

    onTap(searchEl, (target) => {
      const result = this.search.select(target);
      if (result) {
        this.dispatch({ type: "clicked", result, alt: false, pane: false });
      }
      return result !== undefined;
    });

    // The dragged row has to stay on the page until the drag is over.
    searchEl.addEventListener("dragstart", (event) => {
      if (event.target === this.search.input) return;
      window.setTimeout(() => this.containerEl.addClass("is-being-dragged"));
    });
    searchEl.addEventListener("dragend", (event) => {
      if (event.target !== this.search.input) this.close();
    });

    previewEl.addEventListener(
      "keydown",
      (event) => {
        if (!event.ctrlKey || (event.key !== "g" && event.key !== "Tab"))
          return;
        event.preventDefault();
        event.stopImmediatePropagation();
        this.dispatch({ type: "focusRequested", target: "search" });
      },
      { capture: true },
    );

    searchEl.addEventListener("focusin", () =>
      this.dispatch({ type: "focused", target: "search" }),
    );
    previewEl.addEventListener("focusin", () =>
      this.dispatch({ type: "focused", target: "preview" }),
    );
    contentEl.addEventListener("focusout", () => this.keepFocus());
  }

  /** Takes focus back when it is lost to the page. On mobile that is how the keyboard is hidden. */
  private keepFocus(): void {
    if (Platform.isMobile) return;
    window.setTimeout(() => {
      const { doc } = this.contentEl;
      if (this.session.phase !== "ready" || doc.activeElement !== doc.body)
        return;
      this.run({ type: "focus", target: this.session.focus });
    });
  }

  private onKey(event: KeyboardEvent): void {
    const action = actionFor(event, Platform.isMacOS);
    if (!action) return;
    event.preventDefault();
    switch (action.type) {
      case "move":
      case "moveFile":
        this.search[action.type](action.by);
        this.dispatch({ type: "moved", selected: this.search.selected });
        break;
      case "unfold":
        this.search.unfold(action.by);
        break;
      case "open":
        this.dispatch({ type: "openRequested", pane: paneFor(event) });
        break;
      case "preview":
        this.dispatch({ type: "previewRequested" });
        break;
      case "closePreview":
        this.dispatch({ type: "previewClosed" });
        break;
      case "enterPreview":
        this.dispatch({ type: "focusRequested", target: "preview" });
        break;
    }
  }

  private onClick(event: MouseEvent): void {
    // The right button also ends in an `auxclick`.
    if (event.button > 1 || !(event.targetNode instanceof Element)) return;
    if (event.targetNode.closest(QUERY_BUTTONS)) {
      this.dispatch({ type: "queryEdited" });
      return;
    }
    const result = this.search.select(event.targetNode);
    if (!result) return;
    event.preventDefault();
    event.stopPropagation();
    // Alt alone means "open", not one of Obsidian's modifiers.
    this.dispatch({
      type: "clicked",
      result,
      alt: event.altKey,
      pane: paneFor(event),
    });
  }

  private dispatch(event: Event<Result>): void {
    const [state, effects] = update(this.session, event);
    this.session = state;
    this.modalEl.toggleClass("mod-preview", state.preview !== undefined);
    for (const effect of effects) this.attempt(() => this.run(effect));
  }

  private run(effect: Effect<Result>): void {
    switch (effect.type) {
      case "startDelay":
        window.clearTimeout(this.delay);
        this.delay = window.setTimeout(
          () => this.dispatch({ type: "delayElapsed" }),
          PREVIEW_DELAY_MS,
        );
        break;
      case "cancelDelay":
        window.clearTimeout(this.delay);
        break;
      case "load":
        void this.load(effect.result, effect.load);
        break;
      case "clear":
        this.preview.clear();
        break;
      case "focus":
        if (effect.target === "search") this.search.focus();
        else this.preview.focus();
        break;
      case "open":
        void this.openResult(effect);
        break;
      case "notify":
        new Notice("Search & Open could not show this preview.");
        break;
      case "close":
        this.close();
        break;
    }
  }

  private async load(result: Result, load: number): Promise<void> {
    try {
      await this.preview.show(
        result,
        () => this.session.preview?.load === load,
      );
      this.dispatch({ type: "loaded", load });
    } catch (error) {
      console.error("Search & Open:", error);
      this.dispatch({ type: "failed", load });
    }
  }

  private async openResult({
    result,
    pane,
  }: Extract<Effect<Result>, { type: "open" }>): Promise<void> {
    try {
      const leaf = this.app.workspace.getLeaf(pane);
      this.openedTab = this.session.phase !== "closed";
      await leaf.openFile(result.file, {
        // While the search stays open, the new tab must not take focus from it.
        active: this.session.phase === "closed",
        eState: result.openAt,
      });
    } catch (error) {
      this.report(error);
    }
  }

  private addHints(): void {
    const hints = this.modalEl.createDiv("prompt-instructions");
    for (const [keys, does] of HINTS) {
      const hint = hints.createDiv("prompt-instruction");
      hint.createSpan({ cls: "prompt-instruction-command", text: keys });
      hint.createSpan({ text: does });
    }
  }

  /** So that one failure does not stop what comes after it. */
  private attempt(step: () => void): void {
    try {
      step();
    } catch (error) {
      this.report(error);
    }
  }

  private report(
    error: unknown,
    message = "Search & Open ran into a problem. The developer console has the details.",
  ): void {
    console.error("Search & Open:", error);
    new Notice(message);
  }
}

function paneFor(event: KeyboardEvent | MouseEvent) {
  const pane = Keymap.isModEvent(event);
  return pane === true ? "tab" : pane;
}
