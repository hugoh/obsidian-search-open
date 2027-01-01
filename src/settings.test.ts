import { describe, expect, test } from "bun:test";
import { DEFAULTS, parseSettings, pickOptions } from "./settings";

describe("settings", () => {
  test("falls back to defaults for data of the wrong shape", () => {
    for (const raw of [undefined, null, 3, "x", [], {}, { searchOptions: 1 }]) {
      expect(parseSettings(raw)).toEqual(DEFAULTS);
    }
  });

  test("keeps valid fields next to invalid ones", () => {
    const parsed = parseSettings({
      showKeyHints: "yes",
      searchOptions: {
        sortOrder: "alphabetical",
        collapseAll: 1,
        extraContext: true,
      },
    });
    expect(parsed.showKeyHints).toBe(true);
    expect(parsed.searchOptions).toEqual({
      ...DEFAULTS.searchOptions,
      sortOrder: "alphabetical",
      extraContext: true,
    });
  });

  test("sorts by relevance by default and rejects unknown orders", () => {
    expect(DEFAULTS.searchOptions.sortOrder).toBe("byRelevance");
    expect(pickOptions({ sortOrder: "random" }).sortOrder).toBe("byRelevance");
  });

  test("never keeps a query", () => {
    const parsed = parseSettings({ searchOptions: { query: "secret" } });
    expect(JSON.stringify(parsed)).not.toContain("secret");
    expect(pickOptions({ query: "secret" })).not.toHaveProperty("query");
  });
});
