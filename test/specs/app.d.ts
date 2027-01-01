import "obsidian";
import type { TFile, View, WorkspaceLeaf } from "obsidian";
import type { Result } from "../../src/result";
import type { Event } from "../../src/session";

/** The parts of the open search that the specs look at. */
interface OpenSearch {
  contentEl: HTMLElement;
  search: {
    selected?: Result;
    options: { sortOrder: string };
    move(by: 1 | -1): void;
    moveFile(by: 1 | -1): void;
    view: {
      setSortOrder(order: string): void;
      setQuery(query: string): void;
      dom: { resultDomLookup: Map<TFile, { file: TFile; el: HTMLElement }> };
    };
  };
  preview: { file?: TFile; show(): Promise<void> };
  dispatch(event: Event<Result>): void;
  close(): void;
}

declare module "obsidian" {
  interface App {
    plugins: {
      plugins: {
        "search-open": { modal: OpenSearch };
        "recent-files-obsidian": { data: unknown };
      };
      enablePlugin(id: string): Promise<void>;
      disablePlugin(id: string): Promise<void>;
    };
    viewRegistry: {
      registerView(type: string, create: (leaf: WorkspaceLeaf) => View): void;
      unregisterView(type: string): void;
      registerExtensions(extensions: string[], type: string): void;
      unregisterExtensions(extensions: string[]): void;
    };
    commands: { executeCommandById(id: string): boolean };
    internalPlugins: {
      getPluginById(id: string): { enable(): void; disable(): void };
    };
  }

  interface Workspace {
    undoHistory: unknown[];
  }
}
