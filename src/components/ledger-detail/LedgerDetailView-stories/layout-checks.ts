import { expect, within } from "storybook/test";

import { LEDGER_GOALS_SUMMARY_COPY } from "@/components/ledger-detail/copy";

/**
 * The checks the ledger page's layout stories play: what fits each card and
 * where things sit, at each width.
 */

/** On main the two columns widened the page at tablet widths (#802). */
export async function expectPageWithinViewport(canvasElement: HTMLElement) {
  const page = canvasElement.ownerDocument.documentElement;
  await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
}

export function getGoalsScroller(canvasElement: HTMLElement) {
  const scroller = canvasElement.querySelector<HTMLElement>(
    "[data-goals-scroller]",
  );
  if (!scroller) throw new Error("Expected a goals table");
  return scroller;
}

/** The table's last figures, shown in a column only when its card is wide. */
export function getWideColumnDisplay(canvasElement: HTMLElement) {
  // Target, Amount or Repeats, which every tab has; the actions come last.
  const header = getGoalsScroller(canvasElement).querySelector(
    "th:nth-last-child(2)",
  );
  if (!header) throw new Error("Expected a goals table header");
  return getComputedStyle(header).display;
}

function getTransactionTable(canvasElement: HTMLElement) {
  const table = [...canvasElement.querySelectorAll("table")].find(
    (candidate) => candidate.closest("[data-goals-scroller]") === null,
  );
  const scroller = table?.parentElement;
  if (!table || !scroller) throw new Error("Expected a transaction table");
  return { scroller, table };
}

/** The goals come before the transactions at every width (#869). */
export async function expectGoalsAboveTransactions(canvasElement: HTMLElement) {
  const goalsHeading = within(canvasElement).getByRole("heading", {
    name: LEDGER_GOALS_SUMMARY_COPY.title,
  });
  const { table } = getTransactionTable(canvasElement);
  await expect(goalsHeading.getBoundingClientRect().bottom).toBeLessThan(
    table.getBoundingClientRect().top,
  );
}

/** Every row's controls are inside the card before its table is scrolled. */
async function expectRowActionsVisible(scroller: HTMLElement) {
  await expect(scroller.scrollLeft).toBe(0);
  const actions = scroller.querySelectorAll(
    "[data-goals-actions-cell] button, [data-transaction-actions-cell] button",
  );
  if (actions.length === 0) throw new Error("Expected row action buttons");
  const card = scroller.getBoundingClientRect();
  for (const action of actions) {
    const { left, right } = action.getBoundingClientRect();
    await expect(left).toBeGreaterThanOrEqual(card.left - 1);
    await expect(right).toBeLessThanOrEqual(card.right + 1);
  }
}

/**
 * With a mouse, a Budgets & Goals or Bills row's actions sit in their own
 * column, so they never cover the row's last figure (#1302).
 */
async function expectActionsClearOfFigures(scroller: HTMLElement) {
  const cells = scroller.querySelectorAll<HTMLTableCellElement>(
    "td[data-goals-actions-cell]",
  );
  if (cells.length === 0) throw new Error("Expected row action cells");
  for (const cell of cells) {
    const panel = cell.querySelector("button")?.parentElement;
    const figureCell = [...(cell.parentElement?.children ?? [])]
      .slice(0, cell.cellIndex)
      .findLast((other) => getComputedStyle(other).display !== "none");
    if (!panel || !figureCell) throw new Error("Expected a row's actions");
    // Where the figure ends: the cell's padding may slide under the panel.
    const figureRight =
      figureCell.getBoundingClientRect().right -
      parseFloat(getComputedStyle(figureCell).paddingRight);
    await expect(panel.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      figureRight,
    );
  }
}

/**
 * Both tables pin their actions to the card's right edge when they scroll:
 * the goals (#826) and the transactions (#850).
 */
export async function expectActionsVisible(canvasElement: HTMLElement) {
  await expectRowActionsVisible(getGoalsScroller(canvasElement));
  await expectActionsClearOfFigures(getGoalsScroller(canvasElement));
  await expectRowActionsVisible(getTransactionTable(canvasElement).scroller);
}

/**
 * The heading starts at the left edge of the page column the other pages use:
 * 1024px wide, centred, with 16px of padding (#955).
 */
export async function expectHeadingInPageColumn(canvasElement: HTMLElement) {
  const heading = canvasElement.querySelector("h1");
  if (!heading) throw new Error("Expected a page heading");
  const { clientWidth } = canvasElement.ownerDocument.documentElement;
  await expect(heading.getBoundingClientRect().left).toBeCloseTo(
    (clientWidth - 1024) / 2 + 16,
    0,
  );
}

/**
 * Every transaction's description and amount show without scrolling the
 * table sideways (#1207).
 */
export async function expectTransactionsFit(canvasElement: HTMLElement) {
  const { scroller, table } = getTransactionTable(canvasElement);
  await expect(scroller.scrollWidth).toBeLessThanOrEqual(scroller.clientWidth);
  const card = scroller.getBoundingClientRect();
  const amounts = table.querySelectorAll("tbody td:nth-child(5) > span");
  if (amounts.length === 0) throw new Error("Expected transaction amounts");
  for (const amount of amounts) {
    await expect(amount.getBoundingClientRect().right).toBeLessThanOrEqual(
      card.right + 1,
    );
  }
}

/** A full-width goals card fits its whole table and keeps its wide columns. */
export async function expectGoalsTableFits(canvasElement: HTMLElement) {
  const scroller = getGoalsScroller(canvasElement);
  await expect(scroller.scrollWidth).toBeLessThanOrEqual(scroller.clientWidth);
  await expect(getWideColumnDisplay(canvasElement)).toBe("table-cell");
}
