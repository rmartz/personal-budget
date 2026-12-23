import { type CalendarDay, firstCalendarDayOfMonth } from "@/lib/calendar-day";
import { shiftIsoMonth } from "@/lib/dates/months";
import type { HoldingValue } from "@/lib/firebase/schema/holding-values";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * The days an estimate counts: those through `through` (the user's today)
 * and before `before` (the day after the month the estimate is for).
 */
export interface EstimateWindow {
  before: CalendarDay;
  through: CalendarDay;
}

/** The window of a `YYYY-MM` month's estimate, as of the user's `today`. */
export function monthEstimateWindow(
  month: string,
  today: CalendarDay,
): EstimateWindow {
  return {
    before: firstCalendarDayOfMonth(shiftIsoMonth(month, 1)),
    through: today,
  };
}

/** A holding's value worked out from its last entered value (#1080). */
export interface HoldingEstimate {
  /** In dollars; never below zero. */
  amount: number;
  /** The day of the entered value it starts from. */
  since: CalendarDay;
}

function counts(day: CalendarDay, { before, through }: EstimateWindow) {
  return day <= through && day < before;
}

/** The holding's latest entered value within the window, if any. */
function latestValue(
  holdingId: string,
  values: readonly HoldingValue[],
  window: EstimateWindow,
): HoldingValue | undefined {
  return values
    .filter((entry) => entry.holdingId === holdingId)
    .filter(({ date }) => counts(date, window))
    .reduce<HoldingValue | undefined>(
      (latest, entry) =>
        latest === undefined ||
        entry.date > latest.date ||
        (entry.date === latest.date && entry.recordedAt > latest.recordedAt)
          ? entry
          : latest,
      undefined,
    );
}

/** A trade's effect on its holding's value, in cents: a sale takes away. */
export function tradeCents({ amount, kind }: InvestmentTrade): number {
  return (kind === "sell" ? -1 : 1) * dollarsToWholeCents(amount);
}

/**
 * A holding's estimated value: its latest entered value in the window, plus
 * the buys and less the sales recorded after that value's day. A trade on the
 * same day as the value is taken to be in it already. Undefined with no
 * entered value to start from.
 */
export function estimateHoldingValue(
  holdingId: string,
  values: readonly HoldingValue[],
  trades: readonly InvestmentTrade[],
  window: EstimateWindow,
): HoldingEstimate | undefined {
  const anchor = latestValue(holdingId, values, window);
  if (anchor === undefined) return undefined;
  const tradedCents = trades
    .filter((trade) => trade.holdingId === holdingId)
    .filter(({ date }) => date > anchor.date && counts(date, window))
    .reduce((sum, trade) => sum + tradeCents(trade), 0);
  const cents = dollarsToWholeCents(anchor.value) + tradedCents;
  return { amount: Math.max(0, cents) / 100, since: anchor.date };
}

/** The estimates of the holdings that have an entered value to start from. */
export function estimateHoldingValues(
  holdingIds: readonly string[],
  values: readonly HoldingValue[],
  trades: readonly InvestmentTrade[],
  window: EstimateWindow,
): Record<string, HoldingEstimate> {
  return Object.fromEntries(
    holdingIds.flatMap((id) => {
      const estimate = estimateHoldingValue(id, values, trades, window);
      return estimate === undefined ? [] : [[id, estimate]];
    }),
  );
}
