/**
 * The Budgets & Goals table's layout (#1262), as the transaction history's
 * (`ledger-transactions/narrow-table.ts`), and the Bills table's (#1346),
 * whose Next payment and Repeats take the Progress and Target columns. The
 * card is a size container, so these follow the card's width, not the
 * viewport's. Below `@3xl` (48rem) the Priority, Progress and Target (or
 * Amount) columns are hidden, and the progress and target show under the name
 * instead, so a phone shows every row's name, funding, progress and target
 * without scrolling sideways. The wide table, with a budget's notes, needs
 * about 750px, so a phone held sideways stays narrow too.
 *
 * Each row renders both layouts and CSS shows one. So the progress and the
 * target are rendered twice: once in their wide cells (`GOALS_WIDE_ONLY_CELL`)
 * and once under the name (`GOALS_NARROW_ONLY`). Give any test id a distinct
 * narrow name (`data-goal-progress-narrow`).
 */

/** A cell's padding: tighter in a narrow card. */
export const GOALS_CELL = "px-3 py-3 @3xl:px-4";

/** A cell, or heading, shown only in a wide card. */
export const GOALS_WIDE_ONLY_CELL = `hidden ${GOALS_CELL} @3xl:table-cell`;

/** Content shown only in a narrow card, under the row's name. */
export const GOALS_NARROW_ONLY = "mt-1.5 flex @3xl:hidden";

/**
 * The actions cells, the heading included: pinned to the card's right edge,
 * should a wide table be wider than its card (#826), and opaque, so the
 * cells scrolled under them don't show through. On touch screens, where a
 * swipe reveals the row's actions and a narrow row fits its card, they hold
 * no more than a goal's chevron, so they need no edge shadow.
 */
export const GOALS_ACTIONS_CELL =
  "sticky right-0 bg-card shadow-[-6px_0_6px_-6px_rgb(0_0_0/0.2)] pointer-coarse:shadow-none";
