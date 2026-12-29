import {
  type CalendarDay,
  earliestTodayCalendarDay,
  firstCalendarDayOfMonth,
} from "@/lib/dates";
import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";

/**
 * The day each entered cash balance was entered, by account id: where its
 * account's window of Bill payments starts (`billWindow`, #1291). It is the
 * user's own day, stored with the balance. A balance saved before the day was
 * stored counts from its entry time, taken as the earliest day it was
 * anywhere so the browser and the server agree, and one with no time from the
 * month's first day. An account with no balance entered has no day.
 */
export function cashEntryDays(
  stored: Reconciliation | undefined,
): Record<string, CalendarDay> {
  if (stored === undefined) return {};
  const { accountBalances, accountBalancesEnteredOn, month, updatedAt } =
    stored;
  return Object.fromEntries(
    Object.keys(accountBalances).map((id) => {
      const at = stored.accountBalancesUpdatedAt?.[id] ?? updatedAt;
      return [
        id,
        accountBalancesEnteredOn?.[id] ??
          (at === undefined
            ? firstCalendarDayOfMonth(month)
            : earliestTodayCalendarDay(at)),
      ];
    }),
  );
}

/**
 * The entry days /reconcile works with: today for a balance edited on the
 * page and not saved yet, since saving it enters it today. A blank balance
 * has no day, as on the server.
 */
export function entryDaysWithEdits(
  days: Record<string, CalendarDay>,
  stored: Record<string, number | undefined>,
  shown: Record<string, number | undefined>,
  today: CalendarDay,
): Record<string, CalendarDay> {
  return Object.fromEntries(
    Object.entries(shown).flatMap(([id, balance]) =>
      balance === undefined
        ? []
        : [[id, stored[id] === balance ? (days[id] ?? today) : today]],
    ),
  );
}
