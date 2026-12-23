import { calendarDayMonth, serverPostedThroughDay } from "@/lib/calendar-day";
import {
  holdingValueKey,
  holdingValueToFirebase,
} from "@/lib/firebase/schema/holding-values";
import type { ReconciliationPatch } from "@/lib/reconciliation/reconciliation-patch";

/**
 * The value-history paths (under `users/{uid}`) for the holding balances a
 * patch sets or clears (#1080): each is also that day's value of the holding,
 * so a balance entered on Reconcile or Investments builds the history the
 * holding's estimate starts from. The day is the user's (`valuesDate`), or
 * the server's without one; a day outside the month writes no history, since
 * the balance then isn't that day's value.
 */
export function holdingValuePaths(
  month: string,
  patch: ReconciliationPatch,
  recordedAt: Date,
): Record<string, object | null> {
  const date = patch.valuesDate ?? serverPostedThroughDay(recordedAt);
  if (calendarDayMonth(date) !== month) return {};
  return Object.fromEntries(
    Object.entries(patch.holdingBalances ?? {}).map(([holdingId, value]) => [
      `holdingValues/${holdingValueKey(date, holdingId)}`,
      value === null
        ? null
        : holdingValueToFirebase({ date, holdingId, recordedAt, value }),
    ]),
  );
}
