import { calendarDayMonth } from "@/lib/calendar-day";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";
import type { ReconciliationEntryValues } from "@/lib/reconciliation/stored-entries";
import { toCents } from "@/lib/reconciliation/to-cents";

/** A month's recorded trades, latest first. */
export function tradesInMonth(
  month: string,
  trades: readonly InvestmentTrade[],
): InvestmentTrade[] {
  return trades
    .filter(({ date }) => calendarDayMonth(date) === month)
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        b.createdAt.getTime() - a.createdAt.getTime(),
    );
}

/**
 * What a month's recorded trades add up to (#1080): its buys less its sales,
 * negative when more was sold. Undefined when the month has no recorded
 * trade, which is not the same as trades that net to zero.
 */
export function recordedNetTraded(
  month: string,
  trades: readonly InvestmentTrade[],
): number | undefined {
  const inMonth = tradesInMonth(month, trades);
  if (inMonth.length === 0) return undefined;
  return toCents(
    inMonth.reduce(
      (net, { amount, kind }) => net + (kind === "buy" ? amount : -amount),
      0,
    ),
  );
}

/**
 * What a month counts as already traded: its recorded trades once it has
 * one, or else the "Already invested this month" entered before trades were
 * recorded, so a month keeps its result through the change and nothing is
 * counted twice once trades exist.
 */
export function netTradedThisMonth(
  month: string,
  trades: readonly InvestmentTrade[],
  enteredBeforeTrades: number | undefined,
): number {
  return recordedNetTraded(month, trades) ?? enteredBeforeTrades ?? 0;
}

/**
 * A month's entries with what was already traded counted from its recorded
 * trades (`netTradedThisMonth`) and what of it was sold, plus the trades
 * themselves and when each cash balance was entered, so the engine can tell
 * which trades the balances don't include yet (`tradesSinceCashEntered`).
 * `entries.alreadyInvestedThisMonth` is what was entered before trades were
 * recorded.
 */
export function withNetTraded<
  T extends Pick<ReconciliationEntryValues, "alreadyInvestedThisMonth">,
>(
  entries: T,
  month: string,
  trades: readonly InvestmentTrade[],
  cashEnteredAt: Record<string, Date> = {},
): T &
  Required<
    Pick<
      ReconciliationInputs,
      "cashEnteredAt" | "recordedTradesThisMonth" | "soldThisMonth"
    >
  > {
  const inMonth = tradesInMonth(month, trades);
  return {
    ...entries,
    alreadyInvestedThisMonth: netTradedThisMonth(
      month,
      trades,
      entries.alreadyInvestedThisMonth,
    ),
    cashEnteredAt,
    recordedTradesThisMonth: inMonth.map(
      ({ amount, createdAt, date, kind, settlementAccountId }) => ({
        amount: kind === "buy" ? amount : -amount,
        createdAt,
        date,
        ...(settlementAccountId !== undefined && { settlementAccountId }),
      }),
    ),
    soldThisMonth: toCents(
      inMonth
        .filter(({ kind }) => kind === "sell")
        .reduce((sum, { amount }) => sum + amount, 0),
    ),
  };
}
