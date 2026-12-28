/**
 * What a swipe reads from the page: where an event came from, and the scroll
 * box a row sits in.
 */

/**
 * Whether an event comes from inside the row's own DOM. React also bubbles
 * the events of a portal (a dialog or menu the row renders) through the
 * row, and those are never a swipe or a tap on the row.
 */
export function isInRow(event: {
  currentTarget: Element;
  target: EventTarget;
}) {
  return (
    event.target instanceof Node && event.currentTarget.contains(event.target)
  );
}

/**
 * The scroll box a row sits in that is wider inside than out, if any: a
 * sideways drag on the row scrolls it before it slides the row.
 */
export function sidewaysScroller(row: Element | null): HTMLElement | undefined {
  for (let box = row?.parentElement; box; box = box.parentElement) {
    const { overflowX } = getComputedStyle(box);
    if (
      (overflowX === "auto" || overflowX === "scroll") &&
      box.scrollWidth > box.clientWidth
    ) {
      return box;
    }
  }
  return undefined;
}
