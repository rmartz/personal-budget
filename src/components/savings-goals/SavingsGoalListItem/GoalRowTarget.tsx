"use client";

import type { ReactNode } from "react";

/** The pinned actions column's shadow, which a focused control clears too. */
const PINNED_ACTIONS_SHADOW_PX = 8;

/**
 * How far a focused control in a scrolling cell must stay from the goals
 * table's right edge to clear what its row pins there: the actions cell, or
 * with a mouse the Edit and ⋯ panel that floats over it on keyboard focus,
 * whichever is wider.
 */
function pinnedActionsClearance(control: Element): number {
  const row = control.closest("tr");
  const widthOf = (selector: string) =>
    row?.querySelector<HTMLElement>(selector)?.offsetWidth ?? 0;
  return (
    Math.max(
      widthOf("[data-goals-actions-cell]"),
      widthOf("[data-goal-actions]"),
    ) + PINNED_ACTIONS_SHADOW_PX
  );
}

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
          pinnedActionsClearance(event.target) -
          scroller.getBoundingClientRect().right;
        if (hidden > 0) scroller.scrollLeft += hidden;
      }}
    >
      {warning}
      {target}
    </span>
  );
}
