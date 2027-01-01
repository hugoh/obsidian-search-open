const SORT_ORDERS = [
  "byRelevance",
  "alphabetical",
  "alphabeticalReverse",
  "byModifiedTime",
  "byModifiedTimeReverse",
  "byCreatedTime",
  "byCreatedTimeReverse",
];

/** The options of Obsidian's search view that carry over to the next search. */
export interface SearchOptions extends Record<string, unknown> {
  sortOrder: string;
  collapseAll: boolean;
  extraContext: boolean;
  explainSearch: boolean;
  matchingCase: boolean;
}

export interface Settings {
  searchOptions: SearchOptions;
  showKeyHints: boolean;
}

export const DEFAULTS: Settings = {
  searchOptions: {
    sortOrder: "byRelevance",
    collapseAll: false,
    extraContext: false,
    explainSearch: false,
    matchingCase: false,
  },
  showKeyHints: true,
};

function fieldsOf(raw: unknown): Record<string, unknown> {
  return typeof raw === "object" && raw !== null ? { ...raw } : {};
}

/** The known options in `raw`; the query is not one, so it is never kept. */
export function pickOptions(raw: unknown): SearchOptions {
  const fields = fieldsOf(raw);
  const options = { ...DEFAULTS.searchOptions };
  for (const key of [
    "collapseAll",
    "extraContext",
    "explainSearch",
    "matchingCase",
  ] as const) {
    const value = fields[key];
    if (typeof value === "boolean") options[key] = value;
  }
  const { sortOrder } = fields;
  if (typeof sortOrder === "string" && SORT_ORDERS.includes(sortOrder)) {
    options.sortOrder = sortOrder;
  }
  return options;
}

export function parseSettings(raw: unknown): Settings {
  const { searchOptions, showKeyHints } = fieldsOf(raw);
  return {
    searchOptions: pickOptions(searchOptions),
    showKeyHints:
      typeof showKeyHints === "boolean" ? showKeyHints : DEFAULTS.showKeyHints,
  };
}
