import { afterAll, beforeAll } from "vitest";

/**
 * Gives a SwipeReveal's actions `width` pixels for the specs in the calling
 * file. happy-dom lays nothing out, so every `offsetWidth` is 0 there, which
 * SwipeReveal reads as actions that aren't displayed.
 */
export function stubSwipeActionsWidth(width: number) {
  const original = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "offsetWidth",
  );
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
      configurable: true,
      get(this: HTMLElement) {
        return this.hasAttribute("data-swipe-actions") ? width : 0;
      },
    });
  });
  afterAll(() => {
    if (original) {
      Object.defineProperty(HTMLElement.prototype, "offsetWidth", original);
    }
  });
}
