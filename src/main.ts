import { Plugin } from "obsidian";
import { SearchModal } from "./search-modal";
import type { Query } from "./search-pane";
import { DEFAULTS, parseSettings, type Settings } from "./settings";
import { SettingsTab } from "./settings-tab";

const REMEMBER_QUERY_MS = 30_000;

export default class SearchOpenPlugin extends Plugin {
  settings: Settings = DEFAULTS;
  private modal: SearchModal | undefined;
  private last: { query: Query; until: number } | undefined;

  override async onload(): Promise<void> {
    this.settings = parseSettings(await this.loadData());
    this.addSettingTab(new SettingsTab(this.app, this));
    this.addRibbonIcon("text-search", "Search & Open", () => this.search());
    this.addCommand({
      id: "search",
      name: "Search",
      callback: () => this.search(),
    });
    this.addCommand({
      id: "reopen",
      name: "Reopen the last search",
      callback: () => this.search(this.recentQuery()),
    });
  }

  override async onExternalSettingsChange(): Promise<void> {
    this.settings = parseSettings(await this.loadData());
  }

  override onunload(): void {
    this.modal?.close();
  }

  async changeSettings(changes: Partial<Settings>): Promise<void> {
    const before = JSON.stringify(this.settings);
    this.settings = { ...this.settings, ...changes };
    if (JSON.stringify(this.settings) !== before) {
      await this.saveData(this.settings);
    }
  }

  private search(query: Query = { text: "" }): void {
    // First, so that options changed there carry over.
    this.modal?.close();
    this.modal = new SearchModal(this, query, (searchOptions, lastQuery) => {
      this.last = { query: lastQuery, until: Date.now() + REMEMBER_QUERY_MS };
      void this.changeSettings({ searchOptions });
    });
    this.modal.open();
  }

  private recentQuery(): Query | undefined {
    if (this.last && Date.now() > this.last.until) this.last = undefined;
    return this.last?.query;
  }
}
