import type { PaneType } from "obsidian";

type Target = "search" | "preview";
type Pane = PaneType | false;

/** What a search is doing. `R` is a result; two are the same only if identical by `id`. */
export interface State<R> {
  phase: "opening" | "ready" | "closed";
  selected?: R;
  preview?: { result: R; load: number; shown: boolean };
  focus: Target;
  loads: number;
}

export type Event<R> =
  | { type: "ready" }
  | { type: "moved"; selected?: R }
  | { type: "delayElapsed" }
  | { type: "queryEdited" }
  | { type: "previewRequested" }
  | { type: "previewClosed" }
  | { type: "linkFollowed"; result: R }
  | { type: "loaded"; load: number }
  | { type: "failed"; load: number }
  | { type: "clicked"; result: R; alt: boolean; pane: Pane }
  | { type: "openRequested"; pane: Pane }
  | { type: "focusRequested"; target: Target }
  | { type: "focused"; target: Target }
  | { type: "closed" };

export type Effect<R> =
  | { type: "startDelay" }
  | { type: "cancelDelay" }
  | { type: "load"; result: R; load: number }
  | { type: "clear" }
  | { type: "focus"; target: Target }
  | { type: "open"; result: R; pane: Pane }
  | { type: "notify" }
  | { type: "close" };

type Step<R> = [State<R>, Effect<R>[]];

export function initial<R>(): State<R> {
  return { phase: "opening", focus: "search", loads: 0 };
}

function load<R>(state: State<R>, result: R): Step<R> {
  const id = state.loads + 1;
  return [
    { ...state, loads: id, preview: { result, load: id, shown: false } },
    [{ type: "load", result, load: id }],
  ];
}

function focus<R>(state: State<R>, target: Target): Step<R> {
  return [{ ...state, focus: target }, [{ type: "focus", target }]];
}

function clear<R>(state: State<R>): Step<R> {
  return [
    { ...state, preview: undefined },
    state.preview ? [{ type: "clear" }] : [],
  ];
}

/** Runs `next` on the state `step` ended in, after its effects. */
function then<R>(
  [state, effects]: Step<R>,
  next: (s: State<R>) => Step<R>,
): Step<R> {
  const [last, more] = next(state);
  return [last, [...effects, ...more]];
}

/** Opening in a new tab keeps the search open; anything else closes it first. */
function open<R>(state: State<R>, result: R, pane: Pane): Step<R> {
  const opening: Effect<R> = { type: "open", result, pane };
  return [state, pane === "tab" ? [opening] : [{ type: "close" }, opening]];
}

export function update<R extends { id: unknown }>(
  state: State<R>,
  event: Event<R>,
): Step<R> {
  if (state.phase === "closed") return [state, []];
  const { selected, preview } = state;
  const showsSelected =
    preview !== undefined && preview.result.id === selected?.id;
  const stopDelay: Step<R> = [state, [{ type: "cancelDelay" }]];

  switch (event.type) {
    case "ready":
      return focus({ ...state, phase: "ready" }, "search");

    case "moved":
      return [{ ...state, selected: event.selected }, [{ type: "startDelay" }]];

    case "delayElapsed":
      return selected && !showsSelected ? load(state, selected) : [state, []];

    case "queryEdited":
      return then(stopDelay, (s) =>
        clear({ ...s, selected: undefined, focus: "search" }),
      );

    case "previewRequested":
      if (!selected) return [state, []];
      return then(stopDelay, (s) => {
        if (!showsSelected) return load(s, selected);
        return preview.shown
          ? focus(s, "preview")
          : [{ ...s, focus: "preview" }, []];
      });

    case "previewClosed":
      return then(stopDelay, (s) => then(clear(s), (c) => focus(c, "search")));

    case "linkFollowed":
      return then(stopDelay, (s) => load(s, event.result));

    case "loaded":
      if (preview?.load !== event.load) return [state, []];
      return [
        { ...state, preview: { ...preview, shown: true } },
        state.focus === "preview" ? [{ type: "focus", target: "preview" }] : [],
      ];

    case "failed":
      if (preview?.load !== event.load) return [state, []];
      return then(clear(state), (s) => [
        { ...s, focus: "search" },
        [{ type: "notify" }, { type: "focus", target: "search" }],
      ]);

    case "clicked": {
      const { result, alt, pane } = event;
      return then(
        [{ ...state, selected: result }, [{ type: "cancelDelay" }]],
        (s) =>
          alt || pane || !preview
            ? open(s, result, pane)
            : then(load(s, result), (l) => focus(l, "search")),
      );
    }

    case "openRequested":
      if (!selected) return [state, []];
      return then(stopDelay, (s) => open(s, selected, event.pane));

    case "focusRequested":
      return event.target === "preview" && !preview
        ? [state, []]
        : focus(state, event.target);

    case "focused":
      return [{ ...state, focus: event.target }, []];

    case "closed":
      return [
        { ...state, phase: "closed", selected: undefined, preview: undefined },
        [{ type: "cancelDelay" }, { type: "clear" }],
      ];
  }
}
