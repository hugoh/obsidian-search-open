import {
  type App,
  PluginSettingTab,
  type SettingDefinitionItem,
} from "obsidian";
import type SearchOpenPlugin from "./main";

export class SettingsTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly owner: SearchOpenPlugin,
  ) {
    super(app, owner);
  }

  override getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        name: "Show key hints",
        desc: "List the keys under the search. Never shown on mobile.",
        control: { type: "toggle", key: "showKeyHints" },
      },
    ];
  }

  override getControlValue(): boolean {
    return this.owner.settings.showKeyHints;
  }

  override async setControlValue(_key: string, value: unknown): Promise<void> {
    await this.owner.changeSettings({ showKeyHints: value === true });
  }
}
