/**
 * The arithmetic of a swipe that reveals a row's actions, kept apart from
 * the pointer events so it can be tested on its own.
 */

/** How far a finger moves before the swipe picks a direction, in pixels. */
export const DIRECTION_LOCK_DISTANCE = 10;

/** The direction a swipe locked to: across the row, or along the page. */
export type SwipeDirection = "horizontal" | "vertical";

/**
 * The direction a gesture has locked to, or `undefined` while the finger is
 * still within {@link DIRECTION_LOCK_DISTANCE} of where it started. A
 * gesture that is mostly vertical is a scroll, never a swipe.
 */
export function lockDirection(
  dx: number,
  dy: number,
): SwipeDirection | undefined {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < DIRECTION_LOCK_DISTANCE) {
    return undefined;
  }
  return Math.abs(dx) > Math.abs(dy) ? "horizontal" : "vertical";
}

/**
 * How far the row sits from its resting place while a finger drags it: the
 * place it started (`-revealWidth` when open, 0 when closed) plus the drag,
 * kept between fully open and closed.
 */
export function dragOffset(
  startOffset: number,
  dx: number,
  revealWidth: number,
): number {
  return Math.min(0, Math.max(-revealWidth, startOffset + dx));
}

/** Whether a row let go at `offset` settles open: past half its actions. */
export function settlesOpen(offset: number, revealWidth: number): boolean {
  return revealWidth > 0 && offset < -revealWidth / 2;
}
