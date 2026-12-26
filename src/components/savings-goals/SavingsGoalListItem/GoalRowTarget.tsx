"use client";

import type { ReactNode } from "react";

/**
 * How far a focused control in a scrolling cell must stay from the goals
 * table's right edge to clear the pinned actions column: about that column's
 * width (88-96px) plus its shadow.
 */
const PINNED_ACTIONS_CLEARANCE_PX = 104;

export interface GoalRowTargetProps {
  /** The formatted target. */
  target: string;
  /** The cash cap warning, when the target is above the ledger's cap. */
  warning: ReactNode;
}

/**
 * A goal row's target in a wide card, after its cash cap warning, if any.
 *
 * A focused cash cap warning can sit under the pinned actions column, which
 * focus alone doesn't scroll clear of (#826). So it scrolls the goals table
 * sideways until it clears that column. Only the table moves:
 * scrollIntoView would also scroll the page, as when the window regains
 * focus.
 */
export function GoalRowTarget({ target, warning }: GoalRowTargetProps) {
  return (
    <span
      className="inline-flex items-center justify-end gap-1"
      onFocus={(event) => {
        const scroller = event.target.closest("[data-goals-scroller]");
        if (scroller === null) return;
        const hidden =
          event.target.getBoundingClientRect().right +
          PINNED_ACTIONS_CLEARANCE_PX -
          scroller.getBoundingClientRect().right;
        if (hidden > 0) scroller.scrollLeft += hidden;
      }}
    >
      {warning}
      {target}
    </span>
  );
}
