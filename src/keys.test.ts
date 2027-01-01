import { describe, expect, test } from "bun:test";
import { actionFor } from "./keys";

const press = (key: string, held: Partial<KeyboardEvent> = {}, mac = false) =>
  actionFor(
    {
      key,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      altKey: false,
      isComposing: false,
      defaultPrevented: false,
      ...held,
    },
    mac,
  );

describe("search box keys", () => {
  test("moves with the arrows and Ctrl+N, Ctrl+P", () => {
    expect(press("ArrowDown")).toEqual({ type: "move", by: 1 });
    expect(press("ArrowUp")).toEqual({ type: "move", by: -1 });
    expect(press("n", { ctrlKey: true }, true)).toEqual({
      type: "move",
      by: 1,
    });
    expect(press("p", { ctrlKey: true })).toEqual({ type: "move", by: -1 });
  });

  test("moves between files with Mod", () => {
    expect(press("ArrowDown", { ctrlKey: true })).toEqual({
      type: "moveFile",
      by: 1,
    });
    expect(press("ArrowUp", { metaKey: true }, true)).toEqual({
      type: "moveFile",
      by: -1,
    });
    expect(press("ArrowUp", { ctrlKey: true }, true)).toBeUndefined();
  });

  test("unfolds with Shift", () => {
    expect(press("ArrowDown", { shiftKey: true })).toEqual({
      type: "unfold",
      by: 1,
    });
    expect(press("ArrowUp", { shiftKey: true })).toEqual({
      type: "unfold",
      by: -1,
    });
  });

  test("opens, previews and switches", () => {
    expect(press("Enter")).toEqual({ type: "open" });
    expect(press("Enter", { ctrlKey: true, altKey: true })).toEqual({
      type: "open",
    });
    expect(press("Tab")).toEqual({ type: "preview" });
    expect(press("Tab", { shiftKey: true })).toEqual({ type: "closePreview" });
    expect(press("g", { ctrlKey: true })).toEqual({ type: "enterPreview" });
  });

  test("leaves ordinary keys alone", () => {
    for (const key of [
      "n",
      "p",
      "g",
      "ArrowLeft",
      "ArrowRight",
      "Escape",
      "a",
    ]) {
      expect(press(key)).toBeUndefined();
    }
  });

  test("ignores keys pressed while composing", () => {
    expect(press("Enter", { isComposing: true })).toBeUndefined();
  });

  test("ignores keys the operator menu already took", () => {
    expect(press("ArrowDown", { defaultPrevented: true })).toBeUndefined();
  });
});
