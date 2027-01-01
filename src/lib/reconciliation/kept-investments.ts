import type { CalendarDay } from "@/lib/calendar-day";
import { firstCalendarDayOfMonth } from "@/lib/calendar-day";
import { shiftIsoMonth } from "@/lib/dates";
import type { HoldingValue } from "@/lib/firebase/schema/holding-values";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import type { LedgerInvestedMonth } from "@/lib/reconciliation/ledger-invested-months";
import { recordedNetTraded } from "@/lib/reconciliation/net-traded";
import { ledgerTradeOf } from "@/lib/reconciliation/posture-trade";
import { toCents } from "@/lib/reconciliation/to-cents";

/**
 * The first month whose unsold investments count as kept (#1432). Before it
 * every sale the Ledgers called for was recommended, so one with no recorded
 * trade was most likely made and not recorded.
 */
export const KEPT_SINCE = "2027-01";

export interface KeptInvestmentsInput {
  /** The holdings there are now. */
  holdingIds: readonly string[];
  /** The months before `month`, from `KEPT_SINCE` (`ledgerInvestedMonths`). */
  ledgerMonths: readonly LedgerInvestedMonth[];
  /** The month being planned, as `YYYY-MM`. */
  month: string;
  /** The last day whose values and trades count. */
  postedThrough: CalendarDay;
  trades: readonly InvestmentTrade[];
  values: readonly HoldingValue[];
}

/**
 * The investments held only because cash covered a sale the Ledgers called for
 * in an earlier month (#1432): the Ledgers no longer count them, but they are no
 * market gain either. Worked out from what is stored each time, so a trade
 * recorded late or a transaction changed since is simply counted.
 *
 * Each month adds the sale the Ledgers called for beyond what was sold, and
 * takes off a buy they called for beyond what was bought, which these filled.
 * It is never more than the Holdings were ahead of the Ledgers then, as far as
 * their value is known, so a sale that wasn't recorded drops out once the
 * Holdings' values are entered.
 */
export function keptInvestments({
  holdingIds,
  ledgerMonths,
  month: planned,
  postedThrough,
  trades,
  values,
}: KeptInvestmentsInput): number {
  const byMonth = new Map(ledgerMonths.map((entry) => [entry.month, entry]));
  let kept = 0;
  let invested = 0;
  for (
    let month = ledgerMonths[0]?.month ?? planned;
    month < planned;
    month = shiftIsoMonth(month, 1)
  ) {
    const called = byMonth.get(month)?.called ?? 0;
    invested = byMonth.get(month)?.invested ?? invested;
    const left = ledgerTradeOf(called, recordedNetTraded(month, trades) ?? 0);
    kept = Math.max(0, toCents(kept - left));
    if (kept === 0) continue;
    const held = holdingsAtEndOf(month);
    if (held !== undefined) {
      kept = Math.min(kept, Math.max(0, toCents(held - invested)));
    }
  }
  return kept;

  /** What the Holdings were worth, undefined with no value entered by then. */
  function holdingsAtEndOf(month: string): number | undefined {
    const start = firstCalendarDayOfMonth(month);
    const end = firstCalendarDayOfMonth(shiftIsoMonth(month, 1));
    const counts = (date: CalendarDay) => date < end && date <= postedThrough;
    // One deleted since counts while its value was still being entered.
    const ids = new Set([
      ...holdingIds,
      ...values.filter(({ date }) => date >= start).map((v) => v.holdingId),
    ]);
    const worths = [...ids].flatMap((id) => {
      const latest = values
        .filter(({ date, holdingId }) => holdingId === id && counts(date))
        .toSorted(byRecorded)
        .at(-1);
      if (latest === undefined) return [];
      // A trade the value was entered before isn't in it, even on its day.
      const since = trades.filter(
        ({ createdAt, date, holdingId }) =>
          holdingId === id &&
          counts(date) &&
          (date > latest.date ||
            (date === latest.date && createdAt > latest.recordedAt)),
      );
      return [Math.max(0, latest.value + netOf(since))];
    });
    return worths.length === 0
      ? undefined
      : worths.reduce((sum, worth) => sum + worth, 0);
  }
}

const byRecorded = (a: HoldingValue, b: HoldingValue) =>
  a.date.localeCompare(b.date) ||
  a.recordedAt.getTime() - b.recordedAt.getTime();

const netOf = (trades: readonly InvestmentTrade[]) =>
  trades.reduce(
    (net, { amount, kind }) => net + (kind === "buy" ? amount : -amount),
    0,
  );
