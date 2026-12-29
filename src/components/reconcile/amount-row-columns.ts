/**
 * The columns after the amount on each of Reconcile's input rows, the same
 * width on every row so the amounts line up down the page.
 *
 * The aside holds a fixed Bill's View link or an estimate's "est.". A row never
 * needs both, since a fixed amount is never estimated. It is empty, but still
 * takes its width, on every other row.
 */
export const AMOUNT_ASIDE_CLASS = "flex w-12 shrink-0 justify-center";

/** The save mark's column (`ReconcileFieldSaveView`), kept on a row with none. */
export const SAVE_MARK_CLASS = "w-14 shrink-0";

/**
 * The width of a row's amount, input or plain. Narrower on a phone, so a
 * name keeps room for a whole word while still fitting $999,999.99.
 */
export const AMOUNT_WIDTH_CLASS = "w-32 sm:w-36";
