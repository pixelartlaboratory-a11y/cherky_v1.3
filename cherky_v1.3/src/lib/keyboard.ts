// A phone's own keyboard: where it begins, and how much of the screen it covers. There is one way to ask, used by everything that has to
// keep a card clear of it. Two sources are read, and the higher edge wins:
//   · the visual viewport — what Safari on an iPhone and Chrome on Android shrink when the keyboard comes up;
//   · the VirtualKeyboard API (Chrome / Android, and the app's web view) — its own rectangle, when the page asked to be overlaid.
// A change of the visible page smaller than KB_MIN is the browser's own bars (the address bar sliding away …), not a keyboard.

/** how tall a keyboard has to be (px) to count */
const KB_MIN = 110;

type VirtualKeyboard = { boundingRect: { top: number; height: number } };
const virtualKeyboard = (): VirtualKeyboard | undefined =>
  typeof navigator === "undefined" ? undefined : (navigator as Navigator & { virtualKeyboard?: VirtualKeyboard }).virtualKeyboard;

/** where the keyboard begins, in page pixels from the top of the screen — the bottom of the screen when there is no keyboard */
export function keyboardTop(): number {
  if (typeof window === "undefined") return 0;
  let top = window.innerHeight;
  const vv = window.visualViewport;
  // (a page that has been pinch-zoomed has a visual viewport that is smaller for that reason: it says nothing about a keyboard)
  if (vv && !(vv.scale > 1.05)) {
    const bottom = vv.offsetTop + vv.height;
    if (window.innerHeight - bottom > KB_MIN) top = Math.min(top, bottom);
  }
  const r = virtualKeyboard()?.boundingRect;
  if (r && r.height > KB_MIN) top = Math.min(top, r.top);
  return top;
}

/** how much of the screen the keyboard covers (0 = none) */
export const keyboardHeight = (): number => (typeof window === "undefined" ? 0 : Math.max(0, window.innerHeight - keyboardTop()));
