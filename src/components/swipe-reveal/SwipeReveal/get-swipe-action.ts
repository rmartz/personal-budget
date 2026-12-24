import { within } from "@testing-library/react";

/**
 * Finds a SwipeReveal's action button by its label, for specs. The actions
 * are hidden from the accessibility tree, and a row may show a button of the
 * same name, so it looks only inside the swipe's actions. Pass the row as
 * `container` when more than one row swipes: it throws rather than guess.
 */
export function getSwipeAction(
  label: string,
  container: ParentNode = document,
) {
  const all = container.querySelectorAll<HTMLElement>("[data-swipe-actions]");
  const [actions] = all;
  if (actions === undefined) throw new Error("No swipe actions found.");
  if (all.length > 1) {
    throw new Error("More than one row swipes here: pass the row to search.");
  }
  return within(actions).getByText(label);
}
