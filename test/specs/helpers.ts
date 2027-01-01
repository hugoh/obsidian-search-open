import { browser } from "@wdio/globals";
import { Key } from "webdriverio";

const ID = "search-open";
export const SEARCH = `${ID}:search`;
export const REOPEN = `${ID}:reopen`;
export const INPUT = ".search-open-results .search-input-container input";
export const PREVIEW = ".search-open-preview";
export const MODAL = ".search-open";
export const MENU = ".suggestion-container";
export const HINTS = ".search-open .prompt-instructions";

/** Starts from one tab showing Start.md, default settings and no open search. */
export async function reset(settings: unknown = {}): Promise<void> {
  await browser.executeObsidian(
    async ({ app }, id, data) => {
      await app.plugins.disablePlugin(id);
      document.querySelectorAll(".modal-container").forEach((el) => {
        el.remove();
      });
      const dir = `${app.vault.configDir}/plugins/${id}`;
      await app.vault.adapter.write(`${dir}/data.json`, JSON.stringify(data));
      app.workspace.iterateRootLeaves((leaf) => {
        if (leaf !== app.workspace.getMostRecentLeaf()) leaf.detach();
      });
      const start = app.vault.getFileByPath("Start.md");
      if (start) await app.workspace.getLeaf(false).openFile(start);
      await app.plugins.enablePlugin(id);
    },
    ID,
    settings,
  );
  await browser.waitUntil(
    () =>
      browser.executeObsidian(({ app }) =>
        app.vault
          .getMarkdownFiles()
          .every((file) => app.metadataCache.getFileCache(file)),
      ),
    { timeoutMsg: "the vault was never indexed" },
  );
}

export const activeId = () =>
  browser.execute((selector) => {
    const { activeElement } = document;
    if (activeElement?.matches(selector)) return "search";
    if (activeElement?.closest(".search-open-preview")) return "preview";
    return activeElement?.tagName ?? "none";
  }, INPUT);

export async function waitForFocus(where: string): Promise<void> {
  await browser.waitUntil(async () => (await activeId()) === where, {
    timeoutMsg: `focus never reached ${where}`,
  });
}

export async function openSearch(query = "", command = SEARCH): Promise<void> {
  await browser.executeObsidianCommand(command);
  await browser.$(INPUT).waitForExist();
  if (query) await type(query);
}

export async function type(text: string): Promise<void> {
  await waitForFocus("search");
  await browser.keys([...text]);
}

/** The path and text of each row, files first in their group. */
export const rows = () =>
  browser.execute(() =>
    [...document.querySelectorAll(".search-open-results .search-result")].map(
      (file) => ({
        title: file.querySelector(".search-result-file-title .tree-item-inner")
          ?.textContent,
        matches: [...file.querySelectorAll(".search-result-file-match")].map(
          (match) => match.textContent ?? "",
        ),
      }),
    ),
  );

export async function waitForRows(count: number): Promise<void> {
  await browser.waitUntil(async () => (await rows()).length === count, {
    timeoutMsg: `never saw ${count} files`,
  });
}

/** The selected result: its file, and its text if it is a match. */
export const selected = () =>
  browser.executeObsidian(({ app }) => {
    const result = app.plugins.plugins["search-open"].modal?.search.selected;
    return result
      ? { path: result.file.path, match: result.match !== undefined }
      : undefined;
  });

export const previewed = () =>
  browser
    .executeObsidian(({ app }) => {
      const { modal } = app.plugins.plugins["search-open"];
      return modal.preview.file?.path;
    })
    .then((path) => path ?? undefined);

export async function waitForPreview(path: string | undefined): Promise<void> {
  await browser.waitUntil(async () => (await previewed()) === path, {
    timeoutMsg: `the preview never showed ${path}`,
  });
}

export const userFile = () =>
  browser.executeObsidian(
    ({ app }) => app.workspace.getActiveFile()?.path ?? null,
  );

export async function waitForUserFile(path: string): Promise<void> {
  await browser.waitUntil(async () => (await userFile()) === path, {
    timeoutMsg: `the user's tab never showed ${path}`,
  });
}

export const waitForClosed = () =>
  browser.$(MODAL).waitForExist({ reverse: true });

/** Presses Down until the selected result is what is asked for. */
export async function select(path: string, match = false): Promise<void> {
  for (let presses = 0; presses < 20; presses++) {
    await browser.keys(Key.ArrowDown);
    const now = await selected();
    if (now?.path === path && now.match === match) return;
  }
  throw new Error(`no result for ${path}`);
}

/** Everything a search must leave alone. */
export const surroundings = () =>
  browser.executeObsidian(async ({ app }) => {
    const { workspace, vault } = app;
    const files: Record<string, string> = {};
    for (const file of vault.getFiles()) {
      files[file.path] = await vault.adapter.read(file.path);
    }
    const tabs: string[] = [];
    workspace.iterateAllLeaves((leaf) => {
      tabs.push(
        JSON.stringify([leaf.view.getViewType(), leaf.getViewState().state]),
      );
    });
    return {
      files,
      tabs,
      active: workspace.getActiveFile()?.path,
      recent: workspace.getLastOpenFiles(),
      closed: workspace.undoHistory.length,
    };
  });
