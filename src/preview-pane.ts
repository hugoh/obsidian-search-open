import {
  type App,
  type CanvasView,
  FileView,
  parseLinktext,
  type TFile,
  type View,
} from "obsidian";
import { BareLeaf } from "./bare-leaf";
import { markMatch } from "./match-marker";
import type { Result } from "./result";

const LINKS = ".internal-link, .markdown-embed-link";

/** Obsidian's own views, for which `CONTROLS` is known to be enough. */
const KNOWN_VIEWS = ["markdown", "canvas", "bases", "image", "audio", "video"];

/** What can change a file, or the workspace, even in reading mode. */
const CONTROLS = [
  "input",
  "textarea",
  "select",
  "button:not(.copy-code-button)",
  "[contenteditable=true]",
  ".metadata-container",
  ".tag",
  "[class*=bases-]",
  ".canvas-controls",
].join(", ");

const GUARDED_EVENTS = [
  "pointerdown",
  "mousedown",
  "click",
  "auxclick",
  "dblclick",
  "keydown",
  "beforeinput",
] as const;

const BLOCKED_EVENTS = ["contextmenu", "drop", "paste", "cut"] as const;

/** Shows a file for reading, outside the workspace. */
export class PreviewPane {
  private leaf: BareLeaf | undefined;
  private file: TFile | undefined;
  private unmark = () => {};

  constructor(
    private readonly app: App,
    private readonly el: HTMLElement,
    private readonly onLink: (target: Result) => void,
  ) {
    for (const type of GUARDED_EVENTS) {
      el.addEventListener(type, (event) => this.guard(event), {
        capture: true,
      });
    }
    for (const type of BLOCKED_EVENTS) {
      el.addEventListener(type, stop, { capture: true });
    }
  }

  /** Replaces what is shown, unless `isWanted` says otherwise once the file is ready. */
  async show(result: Result, isWanted: () => boolean): Promise<void> {
    const { file } = result;
    // Obsidian would open the file in another application.
    if (!this.app.viewRegistry.getTypeByExtension(file.extension)) {
      this.clear();
      this.el.createDiv({
        cls: "search-open-no-preview",
        text: `No preview for .${file.extension} files`,
      });
      return;
    }

    const leaf = new BareLeaf(this.app);
    try {
      await leaf.showFile(file);
      if (!(leaf.view instanceof FileView) || leaf.view.file !== file) {
        throw new Error(`Obsidian did not open ${file.path}`);
      }
    } catch (error) {
      void leaf.dispose();
      throw error;
    }
    if (!isWanted()) {
      void leaf.dispose();
      return;
    }

    this.clear();
    this.leaf = leaf;
    this.file = file;
    // A canvas has no reading mode.
    if (leaf.view.getViewType() === "canvas") {
      (leaf.view as View as CanvasView).canvas.setReadonly(true);
    }
    leaf.mount(this.el);
    if (result.previewAt) leaf.view.setEphemeralState(result.previewAt);
    if (result.match)
      this.unmark = markMatch(leaf.view.containerEl, result.match);
  }

  focus(): void {
    const target =
      this.el.querySelector<HTMLElement>(
        ".markdown-preview-view, .canvas-wrapper, .view-content",
      ) ?? this.el;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }

  clear(): void {
    this.unmark();
    this.unmark = () => {};
    void this.leaf?.dispose();
    this.leaf = undefined;
    this.file = undefined;
    this.el.empty();
  }

  /** Lets reading through, sends links to `onLink`, and stops everything else. */
  private guard(event: UIEvent): void {
    const node = event.targetNode;
    const target = node instanceof Element ? node : node?.parentElement;
    const view = this.leaf?.view.getViewType();
    if (!target || !view || view === "pdf") return;

    const link = target.closest<HTMLElement>(LINKS);
    if (link) {
      if (event.type === "click" || event.type === "auxclick") {
        stop(event);
        this.follow(link);
      }
      return;
    }
    if (KNOWN_VIEWS.includes(view) && !target.closest(CONTROLS)) return;
    if (event instanceof KeyboardEvent && event.key === "Tab") return;
    stop(event);
  }

  /** A link to a note that does not exist goes nowhere; Obsidian would create it. */
  private follow(link: HTMLElement): void {
    const target =
      link.dataset.href ??
      link.getAttribute("href") ??
      link.closest(".internal-embed")?.getAttribute("src");
    if (!target || !this.file) return;
    const { path, subpath } = parseLinktext(target);
    const file = path
      ? this.app.metadataCache.getFirstLinkpathDest(path, this.file.path)
      : this.file;
    if (!file) return;
    const at = subpath ? { subpath } : {};
    this.onLink({ id: link, file, previewAt: at, openAt: at });
  }
}

function stop(event: Event): void {
  event.preventDefault();
  event.stopImmediatePropagation();
}
