import type { HoldingValue } from "@/lib/firebase/schema/holding-values";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import { tradeCents } from "@/lib/investment-trades/holding-estimate";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** A line of a holding's history: a value entered, or a trade. */
export type HoldingHistoryEvent =
  | { kind: "trade"; trade: InvestmentTrade }
  | { entry: HoldingValue; kind: "value" };

export interface HoldingHistoryRow {
  event: HoldingHistoryEvent;
  /**
   * The holding's value after this line, in dollars: an entered value as
   * entered, a trade added to (or, a sale, taken from) the value before it,
   * never below zero. Undefined before the first entered value.
   */
  value: number | undefined;
}

function dateOf(event: HoldingHistoryEvent): string {
  return event.kind === "value" ? event.entry.date : event.trade.date;
}

/**
 * Oldest first. On one day the trades come before the value entered, which is
 * taken to include them, as the estimate takes it (`estimateHoldingValue`).
 */
function chronological(a: HoldingHistoryEvent, b: HoldingHistoryEvent) {
  const byDate = dateOf(a).localeCompare(dateOf(b));
  if (byDate !== 0) return byDate;
  if (a.kind !== b.kind) return a.kind === "trade" ? -1 : 1;
  return a.kind === "value" && b.kind === "value"
    ? a.entry.recordedAt.getTime() - b.entry.recordedAt.getTime()
    : 0;
}

/**
 * A holding's values over time (#1080): each value entered and each trade,
 * newest first, with the value it leaves the holding at.
 */
export function holdingHistory(
  holdingId: string,
  values: readonly HoldingValue[],
  trades: readonly InvestmentTrade[],
): HoldingHistoryRow[] {
  const events: HoldingHistoryEvent[] = [
    ...values
      .filter((entry) => entry.holdingId === holdingId)
      .map((entry) => ({ entry, kind: "value" as const })),
    ...trades
      .filter((trade) => trade.holdingId === holdingId)
      .map((trade) => ({ kind: "trade" as const, trade })),
  ].toSorted(chronological);
  let cents: number | undefined;
  const rows = events.map((event) => {
    cents =
      event.kind === "value"
        ? dollarsToWholeCents(event.entry.value)
        : cents === undefined
          ? undefined
          : Math.max(0, cents + tradeCents(event.trade));
    return { event, value: cents === undefined ? undefined : cents / 100 };
  });
  return rows.toReversed();
}
