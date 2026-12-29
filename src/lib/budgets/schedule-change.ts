/**
 * A Bill's schedule changing part way through a month (#1291): an edit that
 * gives it a new schedule writes no payment for the new schedule's due days
 * before the edit, and the old schedule's payments on or before it stay.
 */
import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
} from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { sameCadence } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { type Cadence, dueDaysBetween } from "@/lib/schedule";

/** The day a Bill's schedule changed, and its schedule before that day. */
export interface ScheduleChange {
  /** The first day of the schedule in force (a priorSettings key). */
  from: CalendarDay;
  /** The schedule before it, and its payment amount in cents. */
  before: { cadence: Cadence; periodCents: number };
}

/**
 * The latest change from another schedule to `cadence`, the one in force on
 * `date`, made in the month of `date` and on or before it. Undefined when
 * the schedule didn't change this month, or had none before.
 */
export function scheduleChangeIn(
  goal: Pick<BudgetLedgerSavingsGoal, "priorSettings">,
  cadence: Cadence,
  date: CalendarDay,
): ScheduleChange | undefined {
  const month = calendarDayMonth(date);
  const prior = goal.priorSettings ?? {};
  const from = Object.keys(prior)
    .filter((day) => calendarDayMonth(day) === month && day <= date)
    .sort()
    .reverse()
    .find((day) => !sameCadence(prior[day]?.cadence, cadence));
  const settings = from === undefined ? undefined : prior[from];
  return from === undefined ||
    settings?.cadence === undefined ||
    settings.periodAmount === undefined
    ? undefined
    : {
        before: {
          cadence: settings.cadence,
          periodCents: dollarsToWholeCents(settings.periodAmount),
        },
        from,
      };
}

/**
 * The due days of the month of `change.from` up to it under the schedule in
 * force (`cadence`) whose payments were never written, so they count as
 * passed over, and those under the schedule before it whose payments were
 * written. An edit removes only later payments, so the old schedule's
 * payment on the change day stays. A change day both schedules are due on
 * shares one payment key, and the stored payment is the old one at its old
 * amount: it is written for the old schedule and passed over for the new.
 * Two changes on one day keep only the first's settings
 * (`withSettingsRecorded`), so a payment of the schedule in between, written
 * that day, isn't counted, nor is a change-day payment the user skipped
 * before a change to a schedule due that day, which the server then writes
 * at the new amount (#1321).
 */
export function dueDaysBeforeChange(
  cadence: Cadence,
  change: ScheduleChange,
): { inForce: CalendarDay[]; before: CalendarDay[] } {
  const first = firstCalendarDayOfMonth(calendarDayMonth(change.from));
  const before = dueDaysBetween(change.before.cadence, first, change.from);
  const oldDueOnChange = before.includes(change.from);
  return {
    before,
    inForce: dueDaysBetween(cadence, first, change.from).filter(
      (day) => day < change.from || oldDueOnChange,
    ),
  };
}
