import { describe, expect, test } from "bun:test";
import {
  type Effect,
  type Event,
  initial,
  type State,
  update,
} from "./session";

type Row = { id: string };
const a: Row = { id: "a" };
const b: Row = { id: "b" };

/** Feeds events through the session; returns the last state and the effects of the last event. */
function play(...events: Event<Row>[]): [State<Row>, Effect<Row>[]] {
  let state = initial<Row>();
  let effects: Effect<Row>[] = [];
  for (const event of [{ type: "ready" } as const, ...events]) {
    [state, effects] = update(state, event);
  }
  return [state, effects];
}
const move = (selected?: Row): Event<Row> => ({ type: "moved", selected });
const elapsed: Event<Row> = { type: "delayElapsed" };
const loaded = (load: number): Event<Row> => ({ type: "loaded", load });
const shownA = [move(a), elapsed, loaded(1)];

describe("session", () => {
  test("focuses the search box once ready", () => {
    expect(update(initial<Row>(), { type: "ready" })[1]).toEqual([
      { type: "focus", target: "search" },
    ]);
  });

  test("waits before previewing, restarting on every move", () => {
    expect(play(move(a))[1]).toEqual([{ type: "startDelay" }]);
    expect(play(move(a), move(b))[1]).toEqual([{ type: "startDelay" }]);
    expect(play(move(a), move(b), elapsed)[1]).toEqual([
      { type: "load", result: b, load: 1 },
    ]);
  });

  test("does not reload the result already previewed", () => {
    expect(play(...shownA, move(b), move(a), elapsed)[1]).toEqual([]);
  });

  test("editing the query drops the preview and the pending one", () => {
    const [state, effects] = play(...shownA, { type: "queryEdited" });
    expect(state.preview).toBeUndefined();
    expect(state.selected).toBeUndefined();
    expect(effects).toEqual([{ type: "cancelDelay" }, { type: "clear" }]);
    expect(play(move(a), { type: "queryEdited" }, elapsed)[1]).toEqual([]);
  });

  test("ignores loads that are no longer the latest", () => {
    const events = [move(a), elapsed, move(b), elapsed];
    expect(play(...events, loaded(1))[0].preview?.shown).toBe(false);
    expect(play(...events, loaded(2))[0].preview?.shown).toBe(true);
    expect(play(...events, { type: "failed", load: 1 })[1]).toEqual([]);
  });

  test("Tab previews at once, then moves into the preview", () => {
    const tab: Event<Row> = { type: "previewRequested" };
    expect(play(move(a), tab)[1]).toEqual([
      { type: "cancelDelay" },
      { type: "load", result: a, load: 1 },
    ]);
    const [state, effects] = play(...shownA, tab);
    expect(state.focus).toBe("preview");
    expect(effects).toEqual([
      { type: "cancelDelay" },
      { type: "focus", target: "preview" },
    ]);
    expect(play(tab)[1]).toEqual([]);
  });

  test("a second Tab during loading moves in once loaded", () => {
    const tab: Event<Row> = { type: "previewRequested" };
    expect(play(move(a), tab, tab, loaded(1))[1]).toEqual([
      { type: "focus", target: "preview" },
    ]);
  });

  test("a loaded preview takes no focus by itself", () => {
    expect(play(...shownA)[1]).toEqual([]);
  });

  test("Shift+Tab closes the preview and stays in the search box", () => {
    const [state, effects] = play(...shownA, { type: "previewClosed" });
    expect(state.preview).toBeUndefined();
    expect(effects).toEqual([
      { type: "cancelDelay" },
      { type: "clear" },
      { type: "focus", target: "search" },
    ]);
  });

  test("only moves into a preview that exists", () => {
    const enter: Event<Row> = { type: "focusRequested", target: "preview" };
    expect(play(enter)[1]).toEqual([]);
    expect(play(...shownA, enter)[1]).toEqual([
      { type: "focus", target: "preview" },
    ]);
  });

  test("opens, and stays only for a new tab", () => {
    const open = (pane: false | "tab" | "split"): Event<Row> => ({
      type: "openRequested",
      pane,
    });
    expect(play(open(false))[1]).toEqual([]);
    expect(play(move(a), open(false))[1]).toEqual([
      { type: "cancelDelay" },
      { type: "close" },
      { type: "open", result: a, pane: false },
    ]);
    expect(play(move(a), open("split"))[1]).toContainEqual({ type: "close" });
    expect(play(move(a), open("tab"))[1]).toEqual([
      { type: "cancelDelay" },
      { type: "open", result: a, pane: "tab" },
    ]);
  });

  test("a click opens, or previews when a preview is open", () => {
    const click = (alt: boolean): Event<Row> => ({
      type: "clicked",
      result: b,
      alt,
      pane: false,
    });
    expect(play(click(false))[1]).toContainEqual({ type: "close" });
    expect(play(...shownA, click(true))[1]).toContainEqual({
      type: "open",
      result: b,
      pane: false,
    });
    expect(play(...shownA, click(false))[1]).toEqual([
      { type: "cancelDelay" },
      { type: "load", result: b, load: 2 },
      { type: "focus", target: "search" },
    ]);
  });

  test("a followed link replaces the preview, and Tab goes back to the result", () => {
    const link: Event<Row> = { type: "linkFollowed", result: b };
    expect(play(...shownA, link)[1]).toContainEqual({
      type: "load",
      result: b,
      load: 2,
    });
    expect(
      play(...shownA, link, loaded(2), { type: "previewRequested" })[1],
    ).toContainEqual({ type: "load", result: a, load: 3 });
  });

  test("a link followed from inside the preview keeps focus there", () => {
    const [, effects] = play(
      ...shownA,
      { type: "focused", target: "preview" },
      { type: "linkFollowed", result: b },
      loaded(2),
    );
    expect(effects).toEqual([{ type: "focus", target: "preview" }]);
  });

  test("a failed preview is removed, reported, and hands focus back", () => {
    const [state, effects] = play(move(a), elapsed, {
      type: "failed",
      load: 1,
    });
    expect(state.preview).toBeUndefined();
    expect(effects).toEqual([
      { type: "clear" },
      { type: "notify" },
      { type: "focus", target: "search" },
    ]);
  });

  test("nothing happens after closing", () => {
    const [closed, effects] = play(move(a), { type: "closed" });
    expect(effects).toEqual([{ type: "cancelDelay" }, { type: "clear" }]);
    for (const event of [elapsed, loaded(1), move(b), { type: "closed" }]) {
      expect(update(closed, event as Event<Row>)).toEqual([closed, []]);
    }
  });
});
