import {
  type CalendarDay,
  earliestTodayCalendarDay,
  firstCalendarDayOfMonth,
} from "@/lib/calendar-day";
import { parseIsoTimestamp, shiftIsoMonth } from "@/lib/dates";
import type { HoldingValue } from "@/lib/firebase/schema/holding-values";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import { Posture } from "@/lib/firebase/schema/investments";
import type { LedgerInvestedMonth } from "@/lib/reconciliation/ledger-invested-months";
import { recordedNetTraded, soldIn } from "@/lib/reconciliation/net-traded";
import type { PastMonth } from "@/lib/reconciliation/past-months";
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
  /** What was stored for the months before `month` (`pastMonthOf`). */
  pastMonths?: readonly PastMonth[];
  /** For a past month that hasn't closed, which has none of its own yet. */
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
 * these filled, and a sale of them. It is never more than the Holdings were
 * ahead of the Ledgers at the end of a month all their values were entered in,
 * so a sale that wasn't recorded drops out once they are, unless the Holdings
 * have a gain to hide it.
 */
export function keptInvestments({
  holdingIds,
  ledgerMonths,
  month: planned,
  pastMonths = [],
  posture,
  postedThrough,
  trades,
  values: recorded,
}: KeptInvestmentsInput): number {
  // Recorded values last, so that they win a tie: one entered on the 1st is
  // stored as both, at the same moment.
  const values: KnownValue[] = [
    ...pastMonths.flatMap(earlyValuesOf),
    ...recorded,
  ];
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
    const { isComplete, isValued, worth } = holdingsAtEndOf(month);
    const change = keptIn({
      called,
      // Ahead before the month's own trades, by more than was kept already.
      gain: Math.max(0, worth - netTraded - (invested - called) - kept),
      netTraded,
      posture:
        pastMonths.find((past) => past.month === month)?.posture ?? posture,
      sold: soldIn(month, trades),
    });
    // A buy beyond the month's call may only make up for one missed before, or
    // a loss, so it counts as far as it put the Holdings ahead.
    const extraBuy = Math.max(0, netTraded - Math.max(0, called));
    const catchUp = isValued
      ? Math.max(0, kept + change - Math.max(0, worth - invested))
      : 0;
    kept = Math.max(0, toCents(kept + change - Math.min(extraBuy, catchUp)));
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
        // Known only by its trades. With none either, it wasn't held yet.
        const made = trades.filter(
          ({ date, holdingId }) => holdingId === id && counts(date),
        );
        isComplete &&= made.length === 0;
        worth += Math.max(0, netOf(made));
        continue;
      }
      isValued = true;
      isComplete &&= latest.date >= start;
      // An early one was entered on an earlier day than it counts for.
      const enteredOn = latest.isEarly
        ? earliestTodayCalendarDay(latest.recordedAt)
        : latest.date;
      // A trade the value was entered before isn't in it, even on its day, or
      // earlier when it was entered before the month.
      const since = trades.filter(
        ({ createdAt, date, holdingId }) =>
          holdingId === id &&
          counts(date) &&
          (date > latest.date ||
            (date >= enteredOn && createdAt > latest.recordedAt)),
      );
      worth += Math.max(0, latest.value + netOf(since));
    }
    return { isComplete: isComplete && isValued, isValued, worth };
  }
}

/**
 * What a month adds to what is kept (+) or takes off it (−). A sale was of the
 * gain before it was of what is kept, as in the month itself: all of it under
 * Conservative, which sells its gain first, and otherwise what was sold beyond
 * the Ledgers' sale. Conservative also sells a gain by buying that much less. In
 * a month the Ledgers called for a sale, a buy made before that doesn't hide what
 * Conservative sold since. `recommendTrade` counts the planned month's sales by
 * the same rule (`soldAsGain`), so change both together.
 */
function keptIn({
  called,
  gain,
  netTraded,
  posture,
  sold,
}: {
  /** What the Ledgers called for: a buy (+) or a sale (−). */
  called: number;
  gain: number;
  netTraded: number;
  posture: Posture;
  /** What was sold, whatever was bought. */
  sold: number;
}): number {
  const sales =
    posture === Posture.Conservative && called < 0
      ? sold
      : -netTraded - Math.max(0, -called);
  const boughtLess =
    posture === Posture.Conservative && netTraded > 0
      ? Math.max(0, called - netTraded)
      : 0;
  const soldAsGain = Math.min(gain, Math.max(boughtLess, sales));
  return netTraded + soldAsGain - called;
}

/** A value, which `isEarly` when it was entered before its month began. */
type KnownValue = HoldingValue & { isEarly?: true };

/** Balances entered before a month began, as its values on the 1st. */
const earlyValuesOf = ({ enteredEarly, month }: PastMonth): KnownValue[] =>
  Object.entries(enteredEarly).map(([holdingId, { enteredAt, value }]) => ({
    date: firstCalendarDayOfMonth(month),
    holdingId,
    id: `${month}_${holdingId}`,
    isEarly: true,
    recordedAt: parseIsoTimestamp(enteredAt),
    value,
  }));

const byRecorded = (a: HoldingValue, b: HoldingValue) =>
  a.date.localeCompare(b.date) ||
  a.recordedAt.getTime() - b.recordedAt.getTime();

const netOf = (trades: readonly InvestmentTrade[]) =>
  trades.reduce(
    (net, { amount, kind }) => net + (kind === "buy" ? amount : -amount),
    0,
  );
