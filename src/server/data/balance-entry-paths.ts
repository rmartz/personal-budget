import {
  type CalendarDay,
  earliestTodayCalendarDay,
  latestTodayCalendarDay,
} from "@/lib/calendar-day";
import { formatIsoTimestamp } from "@/lib/dates";
import type { ReconciliationPatch } from "@/lib/reconciliation/reconciliation-patch";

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
 * The entry-day path of each cash balance a patch sets, removed for one it
 * clears (#1352). The day is the user's, never later than today anywhere,
 * or the earliest it could be when the patch names none, so a Bill the balance
 * may not have paid stays held. An earlier day is kept: it is an edit whose
 * save was retried later.
 */
export function entryDayPaths(
  {
    accountBalances = {},
    valuesDate,
  }: Pick<ReconciliationPatch, "accountBalances" | "valuesDate">,
  at: Date,
): Record<string, CalendarDay | null> {
  const latest = latestTodayCalendarDay(at);
  const day = valuesDate ?? earliestTodayCalendarDay(at);
  return Object.fromEntries(
    Object.entries(accountBalances).map(([id, amount]) => [
      `accountBalancesEnteredOn/${id}`,
      amount === null ? null : day > latest ? latest : day,
    ]),
  );
}
