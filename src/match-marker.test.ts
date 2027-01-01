import { describe, expect, test } from "bun:test";
import { findWords, matchedWords } from "./match-marker";

describe("match marker", () => {
  test("takes the matched words from the ranges, once each", () => {
    expect(
      matchedWords({
        content: "Apple and apple pie",
        ranges: [
          [0, 5],
          [10, 15],
          [16, 19],
          [9, 10],
        ],
      }),
    ).toEqual(["Apple", "pie"]);
  });

  test("finds words whatever their case", () => {
    expect(findWords("Pie, PIE", ["pie"])).toEqual([
      [0, 3],
      [5, 8],
    ]);
  });

  test("is not shifted by letters that grow in lower case", () => {
    expect(findWords("İİ pie", ["pie"])).toEqual([[3, 6]]);
  });

  test("treats punctuation literally", () => {
    expect(findWords("a.b axb (c)", ["a.b", "(c)"])).toEqual([
      [0, 3],
      [8, 11],
    ]);
  });

  test("prefers the longest of overlapping words", () => {
    expect(findWords("pineapple", ["pine", "pineapple"])).toEqual([[0, 9]]);
  });
});
