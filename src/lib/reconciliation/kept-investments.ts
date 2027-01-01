import type { CalendarDay } from "@/lib/calendar-day";
import { firstCalendarDayOfMonth } from "@/lib/calendar-day";
import { shiftIsoMonth } from "@/lib/dates";
import type { HoldingValue } from "@/lib/firebase/schema/holding-values";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import { Posture } from "@/lib/firebase/schema/investments";
import type { LedgerInvestedMonth } from "@/lib/reconciliation/ledger-invested-months";
import { recordedNetTraded } from "@/lib/reconciliation/net-traded";
import { toCents } from "@/lib/reconciliation/to-cents";

/**
 * The first month whose unsold investments count as kept (#1432): the one the
 * rule began in. Before it every sale the Ledgers called for was recommended,
 * so one with no recorded trade was most likely made and not recorded. That
 * stays true of those months, so this is fixed and never needs to move.
 */
export const KEPT_SINCE = "2027-01";

export interface KeptInvestmentsInput {
  /** The holdings there are now. */
  holdingIds: readonly string[];
  /** The months before `month`, from `KEPT_SINCE` (`ledgerInvestedMonths`). */
  ledgerMonths: readonly LedgerInvestedMonth[];
  /** The month being planned, as `YYYY-MM`. */
  month: string;
  /**
   * Under Conservative a recorded sale is of a gain first, as it recommends.
   * The others sell no gain, so theirs is the Ledgers' sale.
   */
  posture: Posture;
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
 * Each month adds the sale the Ledgers called for beyond what was sold, or what
 * was bought beyond the buy they called for (before an expense later in the
 * month, say), and takes off a buy they called for beyond what was bought, which
 * these filled. It is never more than the Holdings were ahead of the Ledgers at
 * the end of a month all their values were entered in, so a sale that wasn't
 * recorded drops out once they are.
 */
export function keptInvestments({
  holdingIds,
  ledgerMonths,
  month: planned,
  posture,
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
    const netTraded = recordedNetTraded(month, trades) ?? 0;
    const { isComplete, worth } = holdingsAtEndOf(month);
    // Ahead before the month's own trades, by more than was kept already.
    const gain = worth - netTraded - (invested - called) - kept;
    kept = Math.max(
      0,
      toCents(
        kept +
          keptIn({
            called,
            gain: posture === Posture.Conservative ? Math.max(0, gain) : 0,
            netTraded,
          }),
      ),
    );
    if (isComplete) {
      kept = Math.min(kept, Math.max(0, toCents(worth - invested)));
    }
  }
  return kept;

  /**
   * What the Holdings were worth as far as is known, and whether each one's
   * value was entered that month: an older one may have moved since.
   */
  function holdingsAtEndOf(month: string) {
    const start = firstCalendarDayOfMonth(month);
    const end = firstCalendarDayOfMonth(shiftIsoMonth(month, 1));
    const counts = (date: CalendarDay) => date < end && date <= postedThrough;
    // One deleted since counts while its value was still being entered.
    const ids = new Set([
      ...holdingIds,
      ...values.filter(({ date }) => date >= start).map((v) => v.holdingId),
    ]);
    let isComplete = true;
    let isValued = false;
    let worth = 0;
    for (const id of ids) {
      const latest = values
        .filter(({ date, holdingId }) => holdingId === id && counts(date))
        .toSorted(byRecorded)
        .at(-1);
      if (latest === undefined) {
        // With no trade either, it wasn't held yet.
        isComplete &&= !trades.some(
          ({ date, holdingId }) => holdingId === id && counts(date),
        );
        continue;
      }
      isValued = true;
      isComplete &&= latest.date >= start;
      // A trade the value was entered before isn't in it, even on its day.
      const since = trades.filter(
        ({ createdAt, date, holdingId }) =>
          holdingId === id &&
          counts(date) &&
          (date > latest.date ||
            (date === latest.date && createdAt > latest.recordedAt)),
      );
      worth += Math.max(0, latest.value + netOf(since));
    }
    return { isComplete: isComplete && isValued, worth };
  }
}

/** What a month adds to what is kept (+) or takes off it (−). */
function keptIn({
  called,
  gain,
  netTraded,
}: {
  /** What the Ledgers called for: a buy (+) or a sale (−). */
  called: number;
  /** The gain the posture would sell first. */
  gain: number;
  netTraded: number;
}): number {
  if (called > 0) return Math.max(0, netTraded) - called;
  const soldAsGain = Math.min(gain, Math.max(0, -netTraded));
  return Math.max(0, netTraded + soldAsGain - called);
}

const byRecorded = (a: HoldingValue, b: HoldingValue) =>
  a.date.localeCompare(b.date) ||
  a.recordedAt.getTime() - b.recordedAt.getTime();

const netOf = (trades: readonly InvestmentTrade[]) =>
  trades.reduce(
    (net, { amount, kind }) => net + (kind === "buy" ? amount : -amount),
    0,
  );
