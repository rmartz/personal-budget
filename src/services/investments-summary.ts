import type { CalendarDay } from "@/lib/dates";
import type { InvestmentsSummaryData } from "@/lib/reconciliation/investments-summary";
import { fetchApi } from "@/services/api-fetch";

/**
 * Client access to the Investments page's figures through `/api/investments`.
 * The user is derived server-side from the session cookie. `month` is
 * `YYYY-MM`; a transaction falls in it by its calendar day, and counts once
 * it is dated by `postedThrough`, the browser's today (#1157).
 */
export async function getInvestmentsSummary(
  month: string,
  postedThrough: CalendarDay,
): Promise<InvestmentsSummaryData> {
  const query = new URLSearchParams({ month, postedThrough });
  const response = await fetchApi(`/api/investments?${query.toString()}`);
  if (!response.ok) {
    throw new Error(`Investments request failed: ${String(response.status)}`);
  }
  const {
    accounts,
    holdingSnapshot,
    ledgerFigures,
    posture,
    scheduledDeposits,
    summary,
  } = (await response.json()) as InvestmentsSummaryData;
  return {
    accounts,
    holdingSnapshot,
    ledgerFigures,
    posture,
    scheduledDeposits,
    summary,
  };
}
