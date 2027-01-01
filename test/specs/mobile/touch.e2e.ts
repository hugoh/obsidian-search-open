import { strict as assert } from "node:assert";
import { browser } from "@wdio/globals";
import { beforeEach, describe, it } from "mocha";
import {
  HINTS,
  INPUT,
  MODAL,
  openSearch,
  PREVIEW,
  reset,
  surroundings,
  userFile,
  waitForClosed,
  waitForPreview,
  waitForRows,
  waitForUserFile,
} from "../helpers";

async function searchFor(query: string): Promise<void> {
  await openSearch();
  await browser.$(INPUT).setValue(query);
  // It slides in from below the screen, and a tap would miss a moving row.
  let last: number | undefined;
  await browser.waitUntil(
    async () => {
      const previous = last;
      last = await browser.$(INPUT).getLocation("y");
      const height = await browser.execute(() => window.innerHeight);
      return last === previous && last < height;
    },
    { timeoutMsg: "the search never came to rest on the screen" },
  );
}

describe("On mobile", () => {
  beforeEach(() => reset());

  it("runs as Obsidian's mobile app", async () => {
    assert.equal(
      await browser.executeObsidian(
        ({ obsidian }) => obsidian.Platform.isMobile,
      ),
      true,
    );
  });

  it("a tap opens the result", async () => {
    await searchFor("medlar");
    await waitForRows(1);
    await browser.$(".search-open-results .search-result-file-title").click();
    await waitForClosed();
    await waitForUserFile("Other/Pie.md");
  });

  describe("when the browser holds back the click, as iOS does", () => {
    beforeEach(() =>
      browser.execute(() => {
        const page = window as Window & { heldBack?: number };
        page.heldBack = 0;
        window.addEventListener(
          "click",
          (event) => {
            page.heldBack = (page.heldBack ?? 0) + 1;
            event.preventDefault();
            event.stopImmediatePropagation();
          },
          { capture: true, once: true },
        );
      }),
    );

    const touch = () =>
      browser.action("pointer", { parameters: { pointerType: "touch" } });
    const row = () =>
      browser.$(".search-open-results .search-result-file-match");

    it("one tap opens the result, and leaves no click behind", async () => {
      await searchFor("medlar");
      await waitForRows(1);
      await touch().move({ origin: row() }).down().pause(60).up().perform();
      await waitForClosed();
      await waitForUserFile("Other/Pie.md");
      assert.equal(
        await browser.execute(
          () => (window as Window & { heldBack?: number }).heldBack,
        ),
        0,
      );
    });

    it("scrolling or holding a result does not open it", async () => {
      await searchFor("medlar");
      await waitForRows(1);
      await touch()
        .move({ origin: row() })
        .down()
        .move({ origin: row(), y: 80, duration: 200 })
        .up()
        .perform();
      await touch().move({ origin: row() }).down().pause(900).up().perform();
      await browser.pause(500);
      assert.equal(await browser.$(MODAL).isExisting(), true);
      assert.equal(await userFile(), "Start.md");
    });
  });

  it("a tap previews while a preview is open, without side effects", async () => {
    const before = await surroundings();
    await searchFor("medlar");
    await waitForRows(1);
    await browser.executeObsidian(({ app }) => {
      const { modal } = app.plugins.plugins["search-open"];
      modal.search.move(1);
      modal.dispatch({ type: "moved", selected: modal.search.selected });
      modal.dispatch({ type: "previewRequested" });
    });
    await waitForPreview("Other/Pie.md");
    await browser.$(`${PREVIEW} .markdown-preview-view`).waitForDisplayed();
    await browser.$(".search-open-results .search-result-file-match").click();
    await browser.pause(500);
    assert.equal(await browser.$(MODAL).isExisting(), true);
    assert.deepEqual((await surroundings()).tabs, before.tabs);
  });

  it("fills the screen and shows no key hints", async () => {
    await searchFor("quince");
    await waitForRows(3);
    assert.equal(await browser.$(HINTS).isExisting(), false);
    const size = await browser.execute((selector) => {
      const box = document.querySelector(selector)?.getBoundingClientRect();
      return (
        box && {
          width: box.width / innerWidth,
          height: box.height / innerHeight,
        }
      );
    }, MODAL);
    assert.ok(
      size && size.width > 0.95 && size.height > 0.8,
      JSON.stringify(size),
    );
  });
});
