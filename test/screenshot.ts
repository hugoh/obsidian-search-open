import * as path from "node:path";
import { browser } from "@wdio/globals";
import { it } from "mocha";
import {
  MODAL,
  openSearch,
  select,
  waitForPreview,
  waitForRows,
} from "./specs/helpers";

it("takes the README screenshot", async () => {
  // Obsidian follows the system, and the picture should not.
  await browser.execute(() => {
    document.body.classList.replace("theme-dark", "theme-light");
  });
  await openSearch("lemon");
  await waitForRows(6);
  await select("Lemon tart.md", true);
  await waitForPreview("Lemon tart.md");
  // A resting pointer would highlight the result under it.
  await browser.action("pointer").move({ x: 2, y: 2 }).perform();
  // Obsidian flashes the whole paragraph of a match for a while.
  await browser.pause(4000);
  await browser.$(MODAL).saveScreenshot(path.resolve("media/screenshot.png"));
});
