/**
 * The transaction table's layout in a narrow card, such as on a phone (#1207).
 * The card is a size container, so these follow the card's width, not the
 * viewport's. Below `@2xl` the Date, Type and Balance columns are hidden: the
 * date and type show under the description, and the balance under the amount,
 * so each row's description and amount fit without scrolling sideways. The
 * Budgets & Goals table follows the same pattern, in
 * `savings-goals/goals-table.ts`.
 */

/*
 * Each row renders both layouts and CSS shows one. So a field that moves
 * between them (the date, type, Scheduled mark and balance) is rendered
 * twice: once in its wide cell (`WIDE_ONLY_CELL`) and once on a narrow line
 * (`NARROW_ONLY`). Add both copies when adding such a field, and give any
 * test id a distinct narrow name (`scheduled-badge-narrow`).
 */

/*
 * The direction icon's strip (#1427) takes 28px of a narrow card and 40px of a
 * wide one. The cells' padding gave up exactly that, so the description is as
 * wide as before and no row wraps or grows because of the strip. The Directions
 * stories fail if the strip and the padding together take more.
 */

/**
 * For every column between the strip and the actions: the padding above and
 * below, and at the sides in a wide card.
 */
const CELL = "py-3 @2xl:px-3";

/** The description's cell, or its heading. */
export const TRANSACTION_DESCRIPTION_CELL = `pl-1.5 pr-1 ${CELL}`;

/**
 * The amount's cell, or its heading. In a narrow card it ends the row when a
 * pointer can hover, since the actions then take no width.
 */
export const TRANSACTION_AMOUNT_CELL = `pl-0.5 pr-2 ${CELL}`;

/**
 * The direction icon's cell (#1427): only as wide as its icon needs, with no
 * padding above or below, so it never makes a row taller.
 */
export const TRANSACTION_DIRECTION_CELL =
  "w-7 min-w-7 p-0 @2xl:w-10 @2xl:min-w-10";

/** A cell, or heading, shown only in a wide card. */
export const WIDE_ONLY_CELL = `hidden ${CELL} @2xl:table-cell`;

/** Content shown only in a narrow card, on a line of its own. */
export const NARROW_ONLY = "block @2xl:hidden";

/**
 * The actions cells, the heading included, kept at the card's right edge
 * should the table ever be wider than its card, such as with a very long
 * amount (#850). Each cell needs an opaque background, so nothing scrolls
 * through it, set with one of the `ACTIONS_CELL_BG` classes. It is painted
 * on a layer 1px short of the cell's top and bottom, which stay clear: a
 * sticky cell's own background paints over the row borders in Safari, which
 * left the column without them. A touch screen hides the buttons (a row
 * swipes to them instead), so it keeps only the narrow padding there.
 */
export const TRANSACTION_ACTIONS_CELL =
  "sticky right-0 px-1 py-3 pointer-fine:@2xl:px-4 before:absolute before:inset-x-0 before:inset-y-px before:-z-10";

/** The opaque backgrounds an actions cell takes, by the row it is on. */
export const ACTIONS_CELL_BG = {
  /** The heading row's `bg-muted/50` tint over the card. */
  heading: "before:bg-[color-mix(in_srgb,var(--muted),var(--card))]",
  /** A transaction row: its own colour, whichever shade it has. */
  row: "before:bg-(--row-bg)",
  /** A starting balance row's `bg-muted/40` tint over the card. */
  startingBalance:
    "before:bg-[color-mix(in_srgb,var(--muted)_40%,var(--card))]",
} as const;
