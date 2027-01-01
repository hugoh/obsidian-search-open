import { type App, type TFile, type View, WorkspaceLeaf } from "obsidian";

type BareLeafConstructor = new (app: App) => WorkspaceLeaf;

/**
 * A leaf that is not part of the workspace. Obsidian never makes such a leaf the
 * active one, so what happens in it leaves the user's tabs, recent files and
 * closed-tab history alone. Only its view is put on screen.
 */
export class BareLeaf {
  private readonly leaf: WorkspaceLeaf;
  private busy: Promise<unknown> = Promise.resolve();
  private resizes: ResizeObserver | undefined;

  constructor(app: App) {
    this.leaf = new (WorkspaceLeaf as unknown as BareLeafConstructor)(app);
  }

  get view(): View {
    return this.leaf.view;
  }

  async showView(type: string, state: Record<string, unknown>): Promise<void> {
    await this.track(this.leaf.setViewState({ type, state }));
  }

  /** Opens a file for reading; notes are rendered, not edited. */
  async showFile(file: TFile): Promise<void> {
    await this.track(
      this.leaf.openFile(file, { active: false, state: { mode: "preview" } }),
    );
  }

  /** Obsidian does not resize views outside its workspace, so this does. */
  mount(el: HTMLElement): void {
    el.appendChild(this.view.containerEl);
    this.view.onResize();
    this.resizes = new ResizeObserver(() => this.view.onResize());
    this.resizes.observe(el);
  }

  /** Emptied first: Obsidian adds any other leaf it detaches to the closed tabs. */
  async dispose(): Promise<void> {
    this.resizes?.disconnect();
    this.view.containerEl.detach();
    // A leaf ignores a new state while it is still taking the previous one.
    await this.busy.catch(() => {});
    await this.leaf.setViewState({ type: "empty" });
    this.leaf.detach();
  }

  private track<T>(work: Promise<T>): Promise<T> {
    this.busy = work;
    return work;
  }
}
