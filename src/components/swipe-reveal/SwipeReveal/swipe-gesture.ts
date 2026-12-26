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

/**
 * Where a closed row's sideways drag goes: its scroll box, or the row once
 * the box is at its end.
 */
export interface DragSplit {
  /** Where the row's scroll box scrolls to. */
  scrollLeft: number;
  /** The part of the drag left to slide the row by, 0 or negative. */
  slideDx: number;
}

/**
 * How far short of its end a scroll box still counts as at its end. A browser
 * can report a box scrolled to its end as a fraction of a pixel short of it
 * (Chrome on a screen with a fractional pixel ratio), which would otherwise
 * stop its rows from ever sliding.
 */
const END_TOLERANCE_PX = 1;

/**
 * Splits a closed row's sideways drag `dx` between the scroll box it sits in
 * (scrolled to `scrollStart`, at most `maxScroll`) and the row itself. A drag
 * that starts with the box short of its right end only scrolls it, so
 * overshooting the end never opens a row nobody meant to swipe. One that
 * starts at the end slides the row with a left drag and scrolls back with a
 * right one. So a table wider than its box still scrolls sideways from its
 * rows on a touch screen. With no box to scroll (`maxScroll` 0) the whole of
 * a left drag slides the row.
 */
export function splitDrag(
  dx: number,
  scrollStart: number,
  maxScroll: number,
): DragSplit {
  const wanted = scrollStart - dx;
  const startsAtEnd = scrollStart >= maxScroll - END_TOLERANCE_PX;
  return {
    scrollLeft: Math.min(maxScroll, Math.max(0, wanted)),
    slideDx: startsAtEnd && wanted > maxScroll ? maxScroll - wanted : 0,
  };
}
