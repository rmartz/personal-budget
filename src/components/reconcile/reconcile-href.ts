/** The Reconcile page's search parameter that opens it on a `YYYY-MM` month. */
export const RECONCILE_MONTH_PARAM = "month";

/** The Reconcile page, open on `month` (`YYYY-MM`). */
export function reconcileHref(month: string): string {
  return `/reconcile?${new URLSearchParams({ [RECONCILE_MONTH_PARAM]: month }).toString()}`;
}
