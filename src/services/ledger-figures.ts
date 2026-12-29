import type { CalendarDay } from "@/lib/dates";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { LedgerMonthFigures } from "@/lib/reconciliation/ledger-month-figures";
import { fetchApi } from "@/services/api-fetch";

/** A month's ledger figures, and the Bill payments around it (#1291). */
export interface MonthLedgerFigures {
  billPayments: LedgerBillPayment[];
  ledgers: LedgerMonthFigures[];
}

/**
 * Client access to per-ledger monthly figures through `/api/ledger-figures`.
 * The user is derived server-side from the session cookie. `month` is
 * `YYYY-MM`; a transaction falls in it by its calendar day, and counts once
 * it is dated by `postedThrough`, the browser's today (#1157).
 */
export async function getLedgerMonthFigures(
  month: string,
  postedThrough: CalendarDay,
): Promise<MonthLedgerFigures> {
  const query = new URLSearchParams({ month, postedThrough });
  const response = await fetchApi(`/api/ledger-figures?${query.toString()}`);
  if (!response.ok) {
    throw new Error(
      `Ledger figures request failed: ${String(response.status)}`,
    );
  }
  const { billPayments, ledgers } =
    (await response.json()) as MonthLedgerFigures;
  return { billPayments, ledgers };
}
