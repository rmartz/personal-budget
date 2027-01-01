import { firstCalendarDayOfMonth } from "@/lib/calendar-day";
import { parseIsoTimestamp } from "@/lib/dates";
import type { Posture } from "@/lib/firebase/schema/investments";
import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";
import { balanceEntryTimes } from "@/lib/reconciliation/balance-entry-times";

/** What a later month reads from a past month's reconciliation (#1432). */
export interface PastMonth {
  /**
   * The holding balances entered for the month before it began, by id. The
   * value history has none of them (`holdingValuePaths`), since they weren't
   * that day's value.
   */
  enteredEarly: Record<string, number>;
  month: string;
  /** The posture it closed under; absent while it hasn't closed. */
  posture?: Posture;
}

export function pastMonthOf(stored: Reconciliation): PastMonth {
  // To the end of the 1st in UTC, which takes in the day before everywhere. A
  // balance entered on the 1st itself is in the value history, which wins.
  const began = parseIsoTimestamp(
    `${firstCalendarDayOfMonth(stored.month)}T23:59:59.999Z`,
  );
  const { holdings: enteredAt } = balanceEntryTimes(stored);
  return {
    enteredEarly: Object.fromEntries(
      Object.entries(stored.holdingBalances).filter(([id]) => {
        const at = enteredAt[id];
        return at !== undefined && at <= began;
      }),
    ),
    month: stored.month,
    ...(stored.closed !== undefined && { posture: stored.closed.posture }),
  };
}
