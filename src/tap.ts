const MAX_MOVE_PX = 10;
/** Obsidian opens a menu on a long press. */
const MAX_HOLD_MS = 400;

/**
 * Calls `handle` when a finger taps `el`, without waiting for the browser's click:
 * iOS spends the first tap on hover effects or on hiding the keyboard, and only
 * clicks on the second. If `handle` returns true, that click is cancelled.
 */
export function onTap(
  el: HTMLElement,
  handle: (target: Element) => boolean,
): void {
  let start: { x: number; y: number; at: number } | undefined;

  el.addEventListener(
    "touchstart",
    ({ touches, timeStamp }) => {
      const [touch, second] = touches;
      start =
        touch && !second
          ? { x: touch.clientX, y: touch.clientY, at: timeStamp }
          : undefined;
    },
    { passive: true },
  );

  el.addEventListener("touchend", (event) => {
    const touch = event.changedTouches[0];
    // Not cancelable: the browser is scrolling.
    if (!start || !touch || !event.cancelable) return;
    const moved = Math.hypot(touch.clientX - start.x, touch.clientY - start.y);
    const held = event.timeStamp - start.at;
    start = undefined;
    if (moved > MAX_MOVE_PX || held > MAX_HOLD_MS) return;
    if (event.targetNode instanceof Element && handle(event.targetNode)) {
      event.preventDefault();
    }
  });
}
