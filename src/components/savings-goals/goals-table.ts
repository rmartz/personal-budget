import { HOVER_ROW_ACTIONS_PANEL } from "@/components/row-actions/hover-row-actions";

/**
 * The Budgets & Goals table's layout (#1262), as the transaction history's
 * (`ledger-transactions/narrow-table.ts`), and the Bills table's (#1346),
 * whose Next payment and Repeats take the Progress and Target columns. The
 * card is a size container, so these follow the card's width, not the
 * viewport's. Below `@3xl` (48rem) the Priority, Progress and Target (or
 * Amount) columns are hidden, and the progress and target show under the name
 * instead, so a phone shows every row's name, funding, progress and target
 * without scrolling sideways. The wide table must fit its card beside the
 * actions' column, or the actions cover a figure (#1302). So never keep a note
 * that holds an amount on one line (`whitespace-nowrap`): it wraps only when
 * the table needs the room. A goal's short progress label and its ETA fit on
 * one line.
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
 * cells scrolled under them don't show through: a row's own colour, or the
 * card's under the heading. On touch screens, where a
 * swipe reveals the row's actions and a narrow row fits its card, they hold
 * no more than a goal's chevron, so they need no edge shadow.
 */
export const GOALS_ACTIONS_CELL =
  "sticky right-0 bg-[var(--row-bg,var(--card))] shadow-[-6px_0_6px_-6px_rgb(0_0_0/0.2)] pointer-coarse:shadow-none";

/**
 * With a mouse or trackpad, the width of a row's hover actions: two 32px
 * buttons, the gap between them and the panel's padding. The heading holds the
 * column open at it, so the actions show beside the row's last figure, never
 * over it (#1302). Touch screens swipe to the actions, so they give up no
 * width.
 */
export const GOALS_ACTIONS_SPACE =
  "hidden [@media(hover:hover)_and_(pointer:fine)]:block [@media(hover:hover)_and_(pointer:fine)]:w-19";

/**
 * The hover actions' panel (`HOVER_ROW_ACTIONS_PANEL`) in this table: padded
 * to fit `GOALS_ACTIONS_SPACE`, with no edge shadow, since it covers nothing
 * but a goal's chevron.
 */
export const GOALS_ACTIONS_PANEL = `${HOVER_ROW_ACTIONS_PANEL} [@media(hover:hover)]:px-1 [@media(hover:hover)]:shadow-none`;
