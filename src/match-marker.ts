export type Range = [start: number, end: number];

export interface Match {
  content: string;
  ranges: Range[];
}

const NAME = "search-open-match";

/** The different words a match covers, as they are written in the file. */
export function matchedWords({ content, ranges }: Match): string[] {
  const words = new Map<string, string>();
  for (const [start, end] of ranges) {
    const word = content.slice(start, end);
    if (word.trim() && !words.has(word.toLowerCase())) {
      words.set(word.toLowerCase(), word);
    }
  }
  return [...words.values()];
}

/** Where any of `words` occurs in `text`, ignoring case. */
export function findWords(text: string, words: string[]): Range[] {
  if (words.length === 0) return [];
  const anyWord = words
    .toSorted((a, b) => b.length - a.length)
    .map((word) => word.replace(/[$()*+./?[\\\]^{|}]/g, "\\$&"))
    .join("|");
  return [...text.matchAll(new RegExp(anyWord, "giu"))].map((found) => [
    found.index,
    found.index + found[0].length,
  ]);
}

/**
 * Marks the words of a match throughout `el`, including parts rendered later,
 * without touching its DOM. Returns a function that removes the marks.
 */
export function markMatch(el: HTMLElement, match: Match): () => void {
  const words = matchedWords(match);
  const { CSS, Highlight, MutationObserver, NodeFilter } = el.win as Window &
    typeof globalThis;
  // Missing in some older mobile web views, where Obsidian's own flash has to do.
  if (words.length === 0 || !CSS.highlights) return () => {};

  const mark = () => {
    const highlight = new Highlight();
    const texts = el.doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const node = texts.currentNode as Text;
      for (const [start, end] of findWords(node.data, words)) {
        const range = el.doc.createRange();
        range.setStart(node, start);
        range.setEnd(node, end);
        highlight.add(range);
      }
    }
    CSS.highlights.set(NAME, highlight);
  };
  mark();
  const rendered = new MutationObserver(mark);
  rendered.observe(el, { childList: true, subtree: true });
  return () => {
    rendered.disconnect();
    CSS.highlights.delete(NAME);
  };
}
