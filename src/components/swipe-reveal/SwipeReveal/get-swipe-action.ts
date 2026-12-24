import { within } from "@testing-library/react";

/**
 * Finds a SwipeReveal's action button by its label, for specs. The actions
 * are hidden from the accessibility tree, and a row may show a button of the
 * same name, so it looks only inside the swipe's actions.
 */
export function getSwipeAction(
  label: string,
  container: ParentNode = document,
) {
  const actions = container.querySelector<HTMLElement>("[data-swipe-actions]");
  if (actions === null) throw new Error("No swipe actions found.");
  return within(actions).getByText(label);
}
