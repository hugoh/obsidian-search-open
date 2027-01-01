import { strict as assert } from "node:assert";
import { browser } from "@wdio/globals";
import { beforeEach, describe, it } from "mocha";
import { Key } from "webdriverio";
import {
  HINTS,
  INPUT,
  MENU,
  MODAL,
  openSearch,
  REOPEN,
  reset,
  rows,
  select,
  selected,
  surroundings,
  type,
  userFile,
  waitForClosed,
  waitForFocus,
  waitForPreview,
  waitForRows,
  waitForUserFile,
} from "./helpers";

const value = () => browser.$(INPUT).getValue();

describe("Searching", () => {
  beforeEach(() => reset());

  it("opens an empty, focused search from the command and the ribbon", async () => {
    await openSearch();
    await waitForFocus("search");
    assert.equal(await value(), "");
    await browser.keys(Key.Escape);
    await waitForClosed();
    await browser
      .$('.side-dock-ribbon-action[aria-label="Search & Open"]')
      .click();
    await waitForFocus("search");
  });

  it("reopens the last query with its selection", async () => {
    await openSearch("quince");
    await browser.keys([Key.Shift, Key.ArrowLeft]);
    await browser.keys([Key.Shift, Key.ArrowLeft]);
    await browser.keys(Key.Escape);
    if (await browser.$(MODAL).isExisting()) await browser.keys(Key.Escape);
    await waitForClosed();
    await openSearch("", REOPEN);
    await waitForFocus("search");
    assert.equal(await value(), "quince");
    assert.deepEqual(
      await browser.execute((selector) => {
        const input = document.querySelector<HTMLInputElement>(selector);
        return [input?.selectionStart, input?.selectionEnd];
      }, INPUT),
      [4, 6],
    );
  });

  it("shows the operator menu for an operator, not for getting focus", async () => {
    await openSearch();
    await waitForFocus("search");
    await browser.pause(300);
    assert.equal(await browser.$(MENU).isExisting(), false);
    await type("pa");
    await browser.$(MENU).waitForExist();
  });

  it("opening a second search closes the first and keeps its options", async () => {
    await openSearch("quince");
    await browser.executeObsidian(({ app }) => {
      const plugin = app.plugins.plugins["search-open"];
      plugin.modal.search.view.setSortOrder("alphabeticalReverse");
    });
    await openSearch();
    await browser.waitUntil(async () => (await browser.$$(MODAL).length) === 1);
    assert.equal(
      await browser.executeObsidian(({ app }) => {
        const plugin = app.plugins.plugins["search-open"];
        return plugin.modal.search.options.sortOrder;
      }),
      "alphabeticalReverse",
    );
  });

  it("moves through results and stays put at the ends", async () => {
    await openSearch("quince");
    await waitForRows(3);
    await browser.keys(Key.ArrowDown);
    const first = await selected();
    assert.ok(first);
    await browser.keys([Key.Ctrl, "n"]);
    assert.notDeepEqual(await selected(), first);
    await browser.keys([Key.Ctrl, "p"]);
    assert.deepEqual(await selected(), first);
    await browser.keys(Key.ArrowUp);
    assert.deepEqual(await selected(), first);
    for (let presses = 0; presses < 12; presses++)
      await browser.keys(Key.ArrowDown);
    const last = await selected();
    assert.ok(last);
    await browser.keys(Key.ArrowDown);
    assert.deepEqual(await selected(), last);
    await waitForFocus("search");
  });

  it("shows which result is selected", async () => {
    const outline = () =>
      browser.execute(
        () =>
          [
            ...document.querySelectorAll(
              ".search-open-results .search-result-file-match, .search-open-results .search-result-file-title",
            ),
          ].filter((row) => getComputedStyle(row).boxShadow !== "none").length,
      );
    await openSearch("medlar");
    await waitForRows(1);
    assert.equal(await outline(), 0);
    for (const match of [false, true]) {
      await select("Other/Pie.md", match);
      assert.equal(await outline(), 1);
    }
  });

  it("moves between files", async () => {
    await openSearch("quince");
    await waitForRows(3);
    const seen = new Set<string>();
    for (let presses = 0; presses < 3; presses++) {
      await browser.keys([Key.Ctrl, Key.ArrowDown]);
      const now = await selected();
      assert.equal(now?.match, false);
      if (now) seen.add(now.path);
    }
    assert.equal(seen.size, 3);
    const last = await selected();
    await browser.keys([Key.Ctrl, Key.ArrowDown]);
    assert.deepEqual(await selected(), last);
    await browser.keys(Key.ArrowDown);
    assert.equal((await selected())?.match, true);
    await browser.keys([Key.Ctrl, Key.ArrowUp]);
    assert.deepEqual(await selected(), last);
  });

  it("follows the order on screen", async () => {
    await reset({ searchOptions: { sortOrder: "alphabeticalReverse" } });
    await openSearch("quince");
    await waitForRows(3);
    const steps = [
      ...Array.from({ length: 3 }, () => Key.ArrowDown),
      ...Array.from({ length: 2 }, () => Key.ArrowUp),
    ];
    const focused = () =>
      browser.execute(() => {
        const row = document.querySelector(".search-open-results .has-focus");
        return [
          ...document.querySelectorAll(".search-open-results .search-result"),
        ].findIndex((file) => file.contains(row));
      });
    const seen: number[] = [];
    for (const key of steps) {
      await browser.keys([Key.Ctrl, key]);
      seen.push(await focused());
    }
    assert.deepEqual(seen, [0, 1, 2, 1, 0]);
  });

  it("does not slow down with the number of matches", async () => {
    const paths = ["Long 1.md", "Long 2.md"];
    try {
      await browser.executeObsidian(async ({ app }, names) => {
        const text = "A line with zork in it.\n\n".repeat(2000);
        for (const name of names) await app.vault.create(name, text);
      }, paths);
      await openSearch("zork");
      await browser.waitUntil(() =>
        browser.executeObsidian(({ app }) => {
          const { search } = app.plugins.plugins["search-open"].modal;
          return search.view.dom.resultDomLookup.size === 2;
        }),
      );
      const times = await browser.executeObsidian(async ({ app }) => {
        const { search } = app.plugins.plugins["search-open"].modal;
        await sleep(1000);
        search.moveFile(1);
        return ([1, -1] as const).map((by) => {
          const start = performance.now();
          search.moveFile(by);
          return performance.now() - start;
        });
      });
      assert.ok(Math.max(...times) < 500, `took ${times.join(" and ")} ms`);
    } finally {
      await browser.executeObsidian(async ({ app }, names) => {
        for (const name of names) await app.vault.adapter.remove(name);
      }, paths);
    }
  });

  it("folds a file and unfolds it", async () => {
    const shown = async () =>
      (await rows()).reduce((sum, file) => sum + file.matches.length, 0);
    await openSearch("medlar");
    await waitForRows(1);
    await select("Other/Pie.md");
    await browser.keys([Key.Shift, Key.ArrowUp]);
    await browser.waitUntil(async () => (await shown()) === 0);
    await browser.keys([Key.Shift, Key.ArrowDown]);
    await browser.waitUntil(async () => (await shown()) === 1);
  });

  it("Enter opens the result in the user's tab, at the match", async () => {
    await openSearch("quince");
    await waitForRows(3);
    await select("Other/Pie.md", true);
    await browser.keys(Key.Enter);
    await waitForClosed();
    await waitForUserFile("Other/Pie.md");
  });

  it("Mod+Enter opens a new tab and keeps the search", async () => {
    await openSearch("quince");
    await waitForRows(3);
    await select("Other/Pie.md");
    await browser.keys([Key.Ctrl, Key.Enter]);
    await browser.waitUntil(
      async () =>
        (await surroundings()).tabs.filter(
          (tab) =>
            tab.startsWith('["markdown"') && tab.includes("Other/Pie.md"),
        ).length === 1,
    );
    assert.equal(await browser.$(MODAL).isExisting(), true);
    await waitForFocus("search");
  });

  it("closing after Mod+Enter leaves the cursor in the new tab", async () => {
    await openSearch("medlar");
    await waitForRows(1);
    await select("Other/Pie.md");
    await browser.keys([Key.Ctrl, Key.Enter]);
    await waitForUserFile("Other/Pie.md");
    await browser.pause(300);
    await browser.keys(Key.Escape);
    await waitForClosed();
    await browser.waitUntil(
      () =>
        browser.executeObsidian(({ app, obsidian }) => {
          const view = app.workspace.getActiveViewOfType(obsidian.MarkdownView);
          return (
            view?.file?.path === "Other/Pie.md" &&
            view.containerEl.contains(document.activeElement)
          );
        }),
      { timeoutMsg: "the new tab never got focus" },
    );
  });

  it("Mod+Alt+Enter opens in a split and closes the search", async () => {
    await openSearch("medlar");
    await waitForRows(1);
    await select("Other/Pie.md");
    await browser.keys([Key.Ctrl, Key.Alt, Key.Enter]);
    await waitForClosed();
    await waitForUserFile("Other/Pie.md");
    assert.equal(await browser.$$(".mod-root .workspace-tabs").length, 2);
  });

  it("types and moves the caret as in any text field", async () => {
    await openSearch("npg");
    await browser.keys(Key.ArrowLeft);
    await browser.keys("x");
    assert.equal(await value(), "npxg");
  });

  it("a click opens the result; the collapse arrow only collapses", async () => {
    await openSearch("medlar");
    await waitForRows(1);
    await browser.$(".search-open-results .collapse-icon").click();
    assert.equal(await browser.$(MODAL).isExisting(), true);
    assert.equal(await userFile(), "Start.md");
    await browser.$(".search-open-results .search-result-file-title").click();
    await waitForClosed();
    await waitForUserFile("Other/Pie.md");
  });

  it("a result can be dragged into the workspace", async () => {
    await openSearch("medlar");
    await waitForRows(1);
    const from = browser.$(".search-open-results .search-result-file-title");
    const target = browser.$(".mod-root .workspace-tab-header-container");
    await browser
      .action("pointer")
      .move({ origin: from })
      .down()
      .move({ origin: from, x: 20, y: 20, duration: 200 })
      .move({ origin: target, duration: 400 })
      .pause(300)
      .up()
      .perform();
    await waitForClosed();
    await browser.waitUntil(async () =>
      (await surroundings()).tabs.some(
        (tab) => tab.startsWith('["markdown"') && tab.includes("Other/Pie.md"),
      ),
    );
  });

  it("dragging text out of the search box keeps the search open", async () => {
    await openSearch("medlar");
    await waitForRows(1);
    await browser.execute((selector) => {
      const input = document.querySelector(selector);
      for (const type of ["dragstart", "dragend"]) {
        input?.dispatchEvent(new DragEvent(type, { bubbles: true }));
      }
    }, INPUT);
    await browser.pause(300);
    assert.equal(await browser.$(MODAL).isExisting(), true);
    assert.equal(await browser.$(".is-being-dragged").isExisting(), false);
  });

  it("remembers the options, never the query", async () => {
    await openSearch("quince");
    await browser.executeObsidian(({ app }) => {
      const plugin = app.plugins.plugins["search-open"];
      plugin.modal.search.view.setSortOrder("byModifiedTime");
    });
    const data = await browser.executeObsidian(async ({ app }) => {
      await app.plugins.disablePlugin("search-open");
      await sleep(300);
      return app.vault.adapter.read(
        `${app.vault.configDir}/plugins/search-open/data.json`,
      );
    });
    assert.ok(data.includes("byModifiedTime"));
    assert.ok(!data.includes("quince"));
    await waitForClosed();
  });

  it("closing before the search is ready saves nothing", async () => {
    const saved = { searchOptions: { sortOrder: "alphabetical" } };
    await reset(saved);
    const before = await surroundings();
    const data = await browser.executeObsidian(async ({ app }) => {
      app.commands.executeCommandById("search-open:search");
      app.plugins.plugins["search-open"].modal.close();
      await sleep(500);
      return app.vault.adapter.read(
        `${app.vault.configDir}/plugins/search-open/data.json`,
      );
    });
    assert.deepEqual(JSON.parse(data), saved);
    await waitForClosed();
    assert.deepEqual(await surroundings(), before);
  });

  it("keeps settings changed by another device", async () => {
    const data = await browser.executeObsidian(async ({ app }) => {
      const path = `${app.vault.configDir}/plugins/search-open/data.json`;
      await sleep(100);
      await app.vault.adapter.write(path, '{"showKeyHints":false}');
      await sleep(1500);
      app.commands.executeCommandById("search-open:search");
      await sleep(500);
      const { modal } = app.plugins.plugins["search-open"];
      const hints = modal.contentEl.doc.querySelector(
        ".search-open .prompt-instructions",
      );
      modal.search.view.setSortOrder("alphabetical");
      modal.close();
      await sleep(300);
      return {
        hints: hints !== null,
        saved: await app.vault.adapter.read(path),
      };
    });
    assert.equal(data.hints, false);
    assert.ok(data.saved.includes('"showKeyHints": false'), data.saved);
    assert.ok(data.saved.includes('"alphabetical"'), data.saved);
  });

  it("saves only what changed", async () => {
    const saved = { showKeyHints: false };
    await reset(saved);
    await openSearch("quince");
    await waitForRows(3);
    await browser.executeObsidian(({ app }) => {
      app.plugins.plugins["search-open"].modal.close();
    });
    await waitForClosed();
    await browser.pause(300);
    const data = await browser.executeObsidian(({ app }) =>
      app.vault.adapter.read(
        `${app.vault.configDir}/plugins/search-open/data.json`,
      ),
    );
    assert.deepEqual(JSON.parse(data), saved);
  });

  it("shows key hints unless turned off", async () => {
    await openSearch();
    await browser.$(HINTS).waitForDisplayed();
    await reset({ showKeyHints: false });
    await openSearch();
    assert.equal(await browser.$(HINTS).isExisting(), false);
  });

  it("an error while closing does not stop the rest", async () => {
    const before = await surroundings();
    await openSearch("medlar");
    await waitForRows(1);
    await browser.executeObsidian(({ app }) => {
      const { search } = app.plugins.plugins["search-open"].modal;
      Object.defineProperty(search, "options", {
        get() {
          throw new Error("forced by a test");
        },
      });
    });
    await browser.keys(Key.Escape);
    await waitForClosed();
    await browser.$(".notice*=ran into a problem").waitForExist();
    await browser.pause(300);
    assert.deepEqual(await surroundings(), before);
  });

  it("says so when Obsidian's search is turned off", async () => {
    await browser.executeObsidian(({ app }) => {
      app.internalPlugins.getPluginById("global-search").disable();
    });
    try {
      await browser.executeObsidianCommand("search-open:search");
      await browser.$(".notice*=core plugins").waitForExist();
      await waitForClosed();
    } finally {
      await browser.executeObsidian(({ app }) => {
        app.internalPlugins.getPluginById("global-search").enable();
      });
    }
  });

  it("leaves everything as it was, without patching Obsidian", async () => {
    const methods = () =>
      browser.executeObsidian(({ app, obsidian }) => {
        const shared = window as unknown as { seen?: unknown[] };
        const now = [
          app.workspace,
          obsidian.Workspace.prototype,
          obsidian.WorkspaceLeaf.prototype,
        ]
          .flatMap((owner) => {
            const properties = Object.getOwnPropertyDescriptors(owner);
            return Object.values(properties).map(
              ({ value }) => value as unknown,
            );
          })
          .filter((value) => typeof value === "function");
        const before = shared.seen;
        shared.seen = now;
        return !before || before.every((method, i) => method === now[i]);
      });
    await methods();
    const before = await surroundings();
    await openSearch("quince");
    await waitForRows(3);
    await select("Other/Pie.md", true);
    await waitForPreview("Other/Pie.md");
    assert.equal(await methods(), true);
    await browser.keys(Key.Escape);
    await waitForClosed();
    await browser.pause(300);
    assert.deepEqual(await surroundings(), before);
    assert.equal(await methods(), true);
  });

  it("works in a popout window", async () => {
    const result = await browser.executeObsidian(async ({ app }) => {
      const popout = app.workspace.openPopoutLeaf();
      const start = app.vault.getFileByPath("Start.md");
      if (start) await popout.openFile(start);
      popout.view.containerEl.win.focus();
      await sleep(500);
      app.commands.executeCommandById("search-open:search");
      await sleep(500);
      const { modal } = app.plugins.plugins["search-open"];
      const { search, contentEl } = modal;
      search.view.setQuery("quince");
      await sleep(1000);
      for (let i = 0; i < 10 && !search.selected?.match; i++) search.move(1);
      modal.dispatch({ type: "moved", selected: search.selected });
      modal.dispatch({ type: "previewRequested" });
      await sleep(1000);
      const outcome = {
        inPopout: contentEl.doc !== document,
        rows: contentEl.querySelectorAll(".search-result").length,
        preview: modal.preview.file?.path === search.selected?.file.path,
        marked: (
          contentEl.win as Window & typeof globalThis
        ).CSS.highlights.has("search-open-match"),
      };
      modal.close();
      popout.detach();
      return outcome;
    });
    assert.deepEqual(result, {
      inPopout: true,
      rows: 3,
      preview: true,
      marked: true,
    });
  });
});
