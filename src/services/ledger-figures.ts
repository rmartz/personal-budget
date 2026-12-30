import type { CalendarDay } from "@/lib/dates";
import type { LedgersInMonth } from "@/lib/reconciliation/ledgers-in-month";
import { fetchApi } from "@/services/api-fetch";

/**
 * Client access to per-ledger monthly figures through `/api/ledger-figures`.
 * The user is derived server-side from the session cookie. `month` is
 * `YYYY-MM`; a transaction falls in it by its calendar day, and counts once
 * it is dated by `postedThrough`, the browser's today (#1157).
 */
export async function getLedgerMonthFigures(
  month: string,
  postedThrough: CalendarDay,
): Promise<LedgersInMonth> {
  const query = new URLSearchParams({ month, postedThrough });
  const response = await fetchApi(`/api/ledger-figures?${query.toString()}`);
  if (!response.ok) {
    throw new Error(
      `Ledger figures request failed: ${String(response.status)}`,
    );
  }
  const { billPayments, enteredEarlier, ledgers, scheduledDeposits } =
    (await response.json()) as LedgersInMonth;
  return { billPayments, enteredEarlier, ledgers, scheduledDeposits };
}
