export type Action =
  | { type: "move" | "moveFile" | "unfold"; by: 1 | -1 }
  | { type: "open" | "preview" | "closePreview" | "enterPreview" };

type Press = Pick<
  KeyboardEvent,
  | "key"
  | "ctrlKey"
  | "metaKey"
  | "shiftKey"
  | "altKey"
  | "isComposing"
  | "defaultPrevented"
>;

/** What a key pressed in the search box does; undefined leaves it to the text field. */
export function actionFor(press: Press, isMac: boolean): Action | undefined {
  // Prevented already: Obsidian's operator menu is open and took the key.
  if (press.isComposing || press.defaultPrevented) return undefined;
  const held = [
    press.ctrlKey && "Ctrl",
    press.metaKey && "Meta",
    press.altKey && "Alt",
    press.shiftKey && "Shift",
  ]
    .filter(Boolean)
    .join("+");
  const mod = isMac ? "Meta" : "Ctrl";

  switch (press.key) {
    case "ArrowDown":
    case "ArrowUp": {
      const by = press.key === "ArrowDown" ? 1 : -1;
      if (held === "") return { type: "move", by };
      if (held === mod) return { type: "moveFile", by };
      return held === "Shift" ? { type: "unfold", by } : undefined;
    }
    case "n":
      return held === "Ctrl" ? { type: "move", by: 1 } : undefined;
    case "p":
      return held === "Ctrl" ? { type: "move", by: -1 } : undefined;
    case "g":
      return held === "Ctrl" ? { type: "enterPreview" } : undefined;
    case "Tab":
      if (held === "") return { type: "preview" };
      return held === "Shift" ? { type: "closePreview" } : undefined;
    case "Enter":
      return { type: "open" };
    default:
      return undefined;
  }
}
