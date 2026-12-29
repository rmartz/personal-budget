import { type CalendarDay, clampToTodaySomewhere } from "@/lib/calendar-day";
import { formatIsoTimestamp } from "@/lib/dates";

/** The entry-time paths of the balances a patch sets or clears (#1210). */
export function entryTimePaths(
  field: "accountBalances" | "holdingBalances",
  balances: Record<string, unknown> | undefined,
  at: Date,
): Record<string, string> {
  return Object.fromEntries(
    Object.keys(balances ?? {}).map((id) => [
      `${field}UpdatedAt/${id}`,
      formatIsoTimestamp(at),
    ]),
  );
}

/**
 * The entry-day paths of the cash balances a patch sets or clears (#1291):
 * the user's own day (`valuesDate`), kept to a day it is today somewhere. A
 * cleared balance has none, and one set with no day named counts from its
 * entry time (`cashEntryDays`).
 */
export function entryDayPaths(
  balances: Record<string, number | null> | undefined,
  day: CalendarDay | undefined,
  at: Date,
): Record<string, CalendarDay | null> {
  return Object.fromEntries(
    Object.entries(balances ?? {}).map(([id, balance]) => [
      `accountBalancesEnteredOn/${id}`,
      balance === null || day === undefined
        ? null
        : clampToTodaySomewhere(day, at),
    ]),
  );
}
