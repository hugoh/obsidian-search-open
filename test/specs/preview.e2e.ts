import { strict as assert } from "node:assert";
import { browser } from "@wdio/globals";
import { beforeEach, describe, it } from "mocha";
import { Key } from "webdriverio";
import {
  activeId,
  INPUT,
  MODAL,
  openSearch,
  PREVIEW,
  previewed,
  reset,
  select,
  selected,
  surroundings,
  userFile,
  waitForClosed,
  waitForFocus,
  waitForPreview,
  waitForRows,
  waitForUserFile,
} from "./helpers";

const inPreview = (selector: string) => browser.$(`${PREVIEW} ${selector}`);

async function preview(query: string, path: string, match = false) {
  await openSearch(query);
  await browser.$(".search-open-results .search-result").waitForExist();
  await browser.pause(300);
  await select(path, match);
  await browser.keys(Key.Tab);
  await waitForPreview(path);
}

const marks = () =>
  browser.execute(() => {
    const highlight = CSS.highlights.get("search-open-match") as
      | Set<Range>
      | undefined;
    return [...(highlight ?? [])].map(String);
  });

describe("Previewing", () => {
  beforeEach(() => reset());

  it("follows the selection after a pause and leaves focus alone", async () => {
    await openSearch("quince");
    await waitForRows(3);
    await select("Other/Pie.md");
    await waitForPreview("Other/Pie.md");
    await browser.pause(300);
    assert.equal(await activeId(), "search");
    assert.equal(await userFile(), "Start.md");
  });

  it("scrolls to the match and keeps it marked", async () => {
    await openSearch("damson");
    await waitForRows(1);
    await select("Fruit/Pie.md", true);
    await browser.keys(Key.ArrowDown);
    await waitForPreview("Fruit/Pie.md");
    await browser.waitUntil(async () => (await marks()).includes("Damson"));
    const visible = () =>
      browser.execute((selector) => {
        const pane = document.querySelector(selector)?.getBoundingClientRect();
        const highlight = CSS.highlights.get(
          "search-open-match",
        ) as unknown as Set<Range>;
        const last = [...highlight].find((range) => String(range) === "Damson");
        const at = last?.getBoundingClientRect();
        return Boolean(
          pane && at && at.top >= pane.top && at.bottom <= pane.bottom,
        );
      }, PREVIEW);
    await browser.waitUntil(visible, {
      timeoutMsg: "the match is not in view",
    });
    await browser.pause(3500);
    assert.ok((await marks()).includes("Damson"));
    const colour = await browser.execute((selector) => {
      const el = document.querySelector(`${selector} p`);
      return (
        el &&
        getComputedStyle(el, "::highlight(search-open-match)").backgroundColor
      );
    }, PREVIEW);
    assert.ok(
      colour && !/rgba\(0, 0, 0, 0\)|transparent|\/ 0\)/.test(colour),
      `${colour}`,
    );
    await browser.keys(Key.Escape);
    await waitForClosed();
    assert.deepEqual(await marks(), []);
  });

  it("selects the matching card of a canvas and brings it into view", async () => {
    await preview("quince card", "Board.canvas", true);
    await inPreview(
      ".canvas-node.is-focused, .canvas-node.is-selected",
    ).waitForDisplayed();
    const inside = await browser.execute((selector) => {
      const pane = document.querySelector(selector)?.getBoundingClientRect();
      const card = document
        .querySelector(
          `${selector} .canvas-node.is-focused, ${selector} .canvas-node.is-selected`,
        )
        ?.getBoundingClientRect();
      return Boolean(
        pane && card && card.left >= pane.left && card.right <= pane.right,
      );
    }, PREVIEW);
    assert.ok(inside);
  });

  it("a canvas card cannot be deleted or unlocked", async () => {
    const before = await surroundings();
    await preview("quince card", "Board.canvas", true);
    await browser.keys([Key.Ctrl, "g"]);
    await waitForFocus("preview");
    await browser.keys(Key.Backspace);
    await browser.keys(Key.Delete);
    await inPreview(".canvas-control-item").click();
    await browser.keys(Key.Delete);
    await browser.pause(2500);
    assert.deepEqual((await surroundings()).files, before.files);
  });

  it("a note's tasks, properties and title cannot be changed", async () => {
    const before = await surroundings();
    await preview("damson", "Fruit/Pie.md");
    await inPreview(".markdown-preview-view .task-list-item-checkbox").click();
    for (const selector of [
      ".metadata-property-value [contenteditable]",
      ".metadata-property-key input",
      ".inline-title",
    ]) {
      const el = inPreview(`.markdown-preview-view ${selector}`);
      await el.waitForExist();
      await el.click();
      await browser.execute((field) => field.focus(), await el);
      await waitForFocus("preview");
      await browser.keys([..."zzz", Key.Backspace, Key.Enter]);
    }
    await inPreview(".markdown-preview-view .tag").click();
    await browser.pause(2500);
    const after = await surroundings();
    assert.deepEqual(after.files, before.files);
    assert.deepEqual(after.tabs, before.tabs);
  });

  it("links open in the preview, with or without modifiers", async () => {
    await preview("damson", "Fruit/Pie.md");
    await inPreview('a[data-href="Crust"]').click();
    await waitForPreview("Crust.md");
    assert.equal(await userFile(), "Start.md");
    await waitForFocus("preview");
    await browser.keys([Key.Ctrl, "g"]);
    await waitForFocus("search");
    await browser.keys(Key.Tab);
    await waitForPreview("Fruit/Pie.md");
    await inPreview('a[data-href="Crust#Filling"]').click({ button: "middle" });
    await waitForPreview("Crust.md");
    assert.equal(
      (await surroundings()).tabs.filter((t) => t.includes("Crust")).length,
      0,
    );
  });

  it("a link to a missing note does not create it", async () => {
    const before = await surroundings();
    await preview("damson", "Fruit/Pie.md");
    await inPreview('a[data-href="Nowhere"]').click();
    await browser.pause(500);
    assert.equal(await previewed(), "Fruit/Pie.md");
    assert.deepEqual(await surroundings(), before);
  });

  it("typing closes the preview without losing a character", async () => {
    await preview("quince", "Other/Pie.md");
    await browser.keys([..." pie"]);
    assert.equal(await browser.$(INPUT).getValue(), "quince pie");
    await waitForPreview(undefined);
    assert.equal(await browser.$(`${MODAL}.mod-preview`).isExisting(), false);
  });

  for (const [button, selector] of [
    ["clear", ".search-input-clear-button"],
    ["match case", ".clickable-icon"],
  ] as const) {
    it(`the ${button} button drops the preview and the selection`, async () => {
      await preview("QUINCE", "Other/Pie.md");
      await browser
        .$(`.search-open-results .search-input-container ${selector}`)
        .click();
      await waitForRows(0);
      await waitForPreview(undefined);
      await waitForFocus("search");
      await browser.keys(Key.Enter);
      await browser.pause(300);
      assert.equal(await userFile(), "Start.md");
    });
  }

  it("clicks preview the file clicked, even with the same name", async () => {
    await preview("quince", "Fruit/Pie.md");
    const click = async (path: string, keys: string[] = []) => {
      const index = await browser.executeObsidian(({ app }, wanted) => {
        const { search } = app.plugins.plugins["search-open"].modal;
        const rows = [...search.view.dom.resultDomLookup.values()];
        const row = rows.find(({ file }) => file.path === wanted);
        if (!row) throw new Error(`${wanted} is not listed`);
        return [
          ...document.querySelectorAll(".search-open-results .search-result"),
        ].indexOf(row.el);
      }, path);
      const titles = browser.$$(
        ".search-open-results .search-result-file-title",
      );
      const held = browser.action("key");
      for (const key of keys) held.down(key);
      if (keys.length) await held.perform(true);
      await titles[index]?.click();
      if (keys.length) await browser.releaseActions();
    };
    await click("Other/Pie.md");
    await waitForPreview("Other/Pie.md");
    await waitForFocus("search");
    assert.equal(await userFile(), "Start.md");
    await click("Other/Pie.md", [Key.Alt]);
    await waitForClosed();
    await waitForUserFile("Other/Pie.md");
  });

  it("moves into the preview and back, and closes it", async () => {
    await preview("quince", "Other/Pie.md", true);
    await waitForFocus("search");
    await browser.keys(Key.Tab);
    await waitForFocus("preview");
    const before = await selected();
    await browser.keys(Key.ArrowDown);
    assert.deepEqual(await selected(), before);
    await browser.keys([Key.Ctrl, "g"]);
    await waitForFocus("search");
    await browser.keys([Key.Ctrl, "g"]);
    await waitForFocus("preview");
    await browser.keys([Key.Ctrl, Key.Tab]);
    await waitForFocus("search");
    await browser.keys([Key.Shift, Key.Tab]);
    await waitForPreview(undefined);
    await browser.keys("x");
    assert.equal(await browser.$(INPUT).getValue(), "quincex");
  });

  it("leaves the preview from a property or a task", async () => {
    await preview("damson", "Fruit/Pie.md");
    for (const selector of [".metadata-property", ".task-list-item-checkbox"]) {
      const el = await inPreview(`.markdown-preview-view ${selector}`);
      await el.waitForExist();
      await browser.execute((field) => field.focus(), el);
      await waitForFocus("preview");
      await browser.keys([Key.Ctrl, "g"]);
      await waitForFocus("search");
    }
  });

  it("Enter opens in the user's tab while previewing", async () => {
    await preview("quince", "Other/Pie.md", true);
    await browser.keys(Key.Enter);
    await waitForClosed();
    await waitForUserFile("Other/Pie.md");
  });

  for (const [path, selector] of [
    ["Photo.png", "img"],
    ["Paper.pdf", ".pdf-container"],
    ["Table.base", "[class*=bases-]"],
    ["Notes.xyz", ".search-open-no-preview"],
  ] as const) {
    it(`previews ${path} without changing anything`, async () => {
      const before = await surroundings();
      await openSearch(`file:${path}`);
      await browser.pause(700);
      const now = await browser.$(".search-open-results .search-result");
      if (!(await now.isExisting())) {
        // Obsidian's search does not list this type: show it directly.
        await browser.executeObsidian(({ app }, wanted) => {
          const { modal } = app.plugins.plugins["search-open"];
          const file = app.vault.getFileByPath(wanted);
          if (!file) throw new Error(`${wanted} is not in the vault`);
          modal.dispatch({
            type: "linkFollowed",
            result: { id: wanted, file, openAt: {} },
          });
        }, path);
      } else {
        await select(path);
      }
      await inPreview(selector).waitForExist();
      await browser.keys([Key.Ctrl, "g"]);
      await browser.keys(Key.Delete);
      await browser.pause(500);
      await browser.keys(Key.Escape);
      await waitForClosed();
      await browser.pause(300);
      assert.deepEqual(await surroundings(), before);
    });
  }

  it("another plugin's view gets no clicks or keys", async () => {
    await openSearch();
    await browser.executeObsidian(async ({ app, obsidian }) => {
      class Drawing extends obsidian.FileView {
        getViewType() {
          return "test-drawing";
        }
        override canAcceptExtension() {
          return true;
        }
        override async onOpen() {
          const canvas = this.contentEl.createEl("canvas");
          canvas.tabIndex = 0;
          canvas.dataset.heard = "";
          for (const type of ["pointerdown", "mousedown", "click", "keydown"]) {
            canvas.addEventListener(type, () => {
              canvas.dataset.heard += `${type} `;
            });
          }
        }
      }
      app.viewRegistry.registerView(
        "test-drawing",
        (leaf) => new Drawing(leaf),
      );
      app.viewRegistry.registerExtensions(["xyz"], "test-drawing");
      const file = app.vault.getFileByPath("Notes.xyz");
      if (!file) throw new Error("Notes.xyz is not in the vault");
      app.plugins.plugins["search-open"].modal.dispatch({
        type: "linkFollowed",
        result: { id: file, file, openAt: {} },
      });
    });
    try {
      const canvas = await inPreview("canvas");
      await canvas.waitForExist();
      await canvas.click();
      await browser.execute((el) => el.focus(), canvas);
      await waitForFocus("preview");
      await browser.keys(["x"]);
      assert.equal(await canvas.getAttribute("data-heard"), "");
      await browser.keys([Key.Ctrl, "g"]);
      await waitForFocus("search");
    } finally {
      await browser.executeObsidian(({ app }) => {
        app.plugins.plugins["search-open"].modal.close();
        app.viewRegistry.unregisterExtensions(["xyz"]);
        app.viewRegistry.unregisterView("test-drawing");
      });
    }
  });

  it("a preview that fails is reported and removed", async () => {
    await openSearch("quince");
    await waitForRows(3);
    await browser.executeObsidian(({ app }) => {
      const { preview } = app.plugins.plugins["search-open"].modal;
      preview.show = () => Promise.reject(new Error("forced by a test"));
    });
    await browser.keys(Key.ArrowDown);
    await browser.$(".notice*=could not show").waitForExist();
    assert.equal(await browser.$(`${MODAL}.mod-preview`).isExisting(), false);
    assert.equal(await activeId(), "search");
  });
});
