import { strict as assert } from "node:assert";
import { browser } from "@wdio/globals";
import { after, before, beforeEach, describe, it } from "mocha";
import { Key } from "webdriverio";
import {
  openSearch,
  reset,
  select,
  waitForClosed,
  waitForPreview,
  waitForRows,
  waitForUserFile,
} from "./helpers";

const RECENT = "recent-files-obsidian" as const;

const listed = () =>
  browser.executeObsidian(({ app }, id) => {
    return JSON.stringify(app.plugins.plugins[id].data);
  }, RECENT);

describe("The Recent Files plugin", () => {
  before(() =>
    browser.executeObsidian(
      ({ app }, id) => app.plugins.enablePlugin(id),
      RECENT,
    ),
  );
  after(() =>
    browser.executeObsidian(
      ({ app }, id) => app.plugins.disablePlugin(id),
      RECENT,
    ),
  );
  beforeEach(() => reset());

  it("lists a file that was opened, not one that was only previewed", async () => {
    await openSearch("quince");
    await waitForRows(3);
    await select("Other/Pie.md");
    await waitForPreview("Other/Pie.md");
    await select("Fruit/Pie.md");
    await waitForPreview("Fruit/Pie.md");
    await browser.keys(Key.Enter);
    await waitForClosed();
    await waitForUserFile("Fruit/Pie.md");
    await browser.waitUntil(async () =>
      (await listed()).includes("Fruit/Pie.md"),
    );
    assert.ok(!(await listed()).includes("Other/Pie.md"));
  });
});
