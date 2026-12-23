import { calendarDayMonth } from "@/lib/calendar-day";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";
import type { ReconciliationEntryValues } from "@/lib/reconciliation/stored-entries";
import { toCents } from "@/lib/reconciliation/to-cents";
import type { TradeShare } from "@/lib/reconciliation/trade-settlements";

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
 * The month's recorded trades that the entered cash balances don't include yet
 * (#1210): those recorded after a cash balance was last written. Each is
 * signed the way it moves cash: a buy (+) leaves its settlement account, and a
 * sale (−) lands in it. A month with no `cashEnteredAt` counts every trade as
 * in the balances, as before the time was stored.
 */
export function tradesSinceCashEntered(
  month: string,
  trades: readonly InvestmentTrade[],
  cashEnteredAt: Date | undefined,
): TradeShare[] {
  if (cashEnteredAt === undefined) return [];
  return tradesInMonth(month, trades)
    .filter(({ createdAt }) => createdAt.getTime() > cashEnteredAt.getTime())
    .map(({ amount, kind, settlementAccountId }) => ({
      amount: kind === "buy" ? amount : -amount,
      ...(settlementAccountId !== undefined && { settlementAccountId }),
    }));
}

/**
 * A month's entries with what was already traded counted from its recorded
 * trades (`netTradedThisMonth`), and the trades the cash balances don't
 * include yet (`tradesSinceCashEntered`). `entries.alreadyInvestedThisMonth`
 * is what was entered before trades were recorded.
 */
export function withNetTraded<
  T extends Pick<ReconciliationEntryValues, "alreadyInvestedThisMonth">,
>(
  entries: T,
  month: string,
  trades: readonly InvestmentTrade[],
  cashEnteredAt?: Date,
): T & Pick<ReconciliationInputs, "tradesSinceCashEntered"> {
  return {
    ...entries,
    alreadyInvestedThisMonth: netTradedThisMonth(
      month,
      trades,
      entries.alreadyInvestedThisMonth,
    ),
    tradesSinceCashEntered: tradesSinceCashEntered(
      month,
      trades,
      cashEnteredAt,
    ),
  };
}
