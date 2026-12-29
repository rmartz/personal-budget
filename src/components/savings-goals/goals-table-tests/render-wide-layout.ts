import { render } from "@testing-library/react";
import type { ReactElement } from "react";

/**
 * Removes the copy of each row's progress and target that shows under its
 * name in a narrow card (#1262). Each row renders both layouts and CSS shows
 * one, which happy-dom doesn't apply, so a spec of the wide layout would
 * find everything twice. React still owns the removed nodes, so a spec that
 * uses it must not rerender the rows.
 */
export function removeNarrowCopies() {
  for (const narrow of document.querySelectorAll(
    "[data-goal-narrow-details], [data-budget-narrow-details], [data-bill-narrow-details]",
  )) {
    narrow.remove();
  }
}

/** `render`, then {@link removeNarrowCopies}: for specs of the wide layout. */
export function renderWideLayout(ui: ReactElement) {
  const result = render(ui);
  removeNarrowCopies();
  return result;
}
