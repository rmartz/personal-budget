import {
  type CalendarDay,
  earliestTodayCalendarDay,
  latestTodayCalendarDay,
} from "@/lib/calendar-day";
import { formatIsoTimestamp } from "@/lib/dates";
import type { BillPaidMark } from "@/lib/firebase/schema/reconciliations";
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

/** `day`, or the latest day it is anywhere if a clock ahead sent a later one. */
function notAfterToday(day: CalendarDay, at: Date): CalendarDay {
  const latest = latestTodayCalendarDay(at);
  return day > latest ? latest : day;
}

/**
 * The path of each mark a patch sets or clears (#1352), its day bounded as a
 * balance's is, or a clock ahead would keep it holding cash past that balance.
 */
export function paidMarkPaths(
  { paidBillPayments = {} }: Pick<ReconciliationPatch, "paidBillPayments">,
  at: Date,
): Record<string, BillPaidMark | null> {
  return Object.fromEntries(
    Object.entries(paidBillPayments).map(([id, mark]) => [
      `paidBillPayments/${id}`,
      mark === null ? null : withBoundedDay(mark, at),
    ]),
  );
}

function withBoundedDay(mark: BillPaidMark, at: Date): BillPaidMark {
  if (mark === true) return true;
  return "paidOn" in mark
    ? { ...mark, paidOn: notAfterToday(mark.paidOn, at) }
    : { ...mark, enteredOn: notAfterToday(mark.enteredOn, at) };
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
  const day = notAfterToday(valuesDate ?? earliestTodayCalendarDay(at), at);
  return Object.fromEntries(
    Object.entries(accountBalances).map(([id, amount]) => [
      `accountBalancesEnteredOn/${id}`,
      amount === null ? null : day,
    ]),
  );
}
