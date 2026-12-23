import { type CalendarDay, calendarDayMonth } from "@/lib/calendar-day";
import type { HoldingValue } from "@/lib/firebase/schema/holding-values";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import {
  estimateHoldingValue,
  monthEstimateWindow,
} from "@/lib/investment-trades/holding-estimate";

export interface CurrentHoldingValueInput {
  /** The holding's balance entered for this month, if any. */
  entered: number | undefined;
  holdingId: string;
  today: CalendarDay;
  trades: readonly InvestmentTrade[];
  values: readonly HoldingValue[];
}

/**
 * A holding's value today (#1080), as Reconcile counts it for this month: the
 * balance entered for the month, or else its estimate (`since` set). Undefined
 * with neither.
 */
export function currentHoldingValue({
  entered,
  holdingId,
  today,
  trades,
  values,
}: CurrentHoldingValueInput):
  { amount: number; since?: CalendarDay } | undefined {
  if (entered !== undefined) return { amount: entered };
  return estimateHoldingValue(
    holdingId,
    values,
    trades,
    monthEstimateWindow(calendarDayMonth(today), today),
  );
}
