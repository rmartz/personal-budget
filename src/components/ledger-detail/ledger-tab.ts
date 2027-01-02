/** The Ledger page's tabs over what the Ledger funds (#1346). */

/** The Ledger page's search parameter that names the tab it shows. */
export const LEDGER_TAB_PARAM = "tab";

/** The tabs, in the order they show. */
export const LEDGER_TABS = ["budgets-goals", "bills"] as const;
export type LedgerTab = (typeof LEDGER_TABS)[number];

/** Whether a value names one of the tabs. */
export function isLedgerTab(value: unknown): value is LedgerTab {
  return LEDGER_TABS.some((tab) => tab === value);
}

/** A Ledger's page, open on one of its tabs. */
export function ledgerTabHref(ledgerId: string, tab: LedgerTab): string {
  return `/ledgers/${ledgerId}?${LEDGER_TAB_PARAM}=${tab}`;
}

/**
 * The tab a Ledger opens on when its URL names none: the first, unless Bills
 * are all it has.
 */
export function defaultLedgerTab(counts: Record<LedgerTab, number>): LedgerTab {
  return counts["budgets-goals"] === 0 && counts.bills > 0
    ? "bills"
    : "budgets-goals";
}
