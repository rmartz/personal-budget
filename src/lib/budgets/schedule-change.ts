/**
 * A Bill's schedule changing part way through a month (#1291): an edit that
 * gives it a new schedule writes no payment for the new schedule's due days
 * before the edit, and the old schedule's payments before it stay.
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
 * The due days of the month of `change.from` that fall before it, under the
 * schedule in force (`cadence`, never written: they count as passed over)
 * and under the schedule before it (whose payments were written then).
 */
export function dueDaysBeforeChange(
  cadence: Cadence,
  change: ScheduleChange,
): { inForce: CalendarDay[]; before: CalendarDay[] } {
  const first = firstCalendarDayOfMonth(calendarDayMonth(change.from));
  const beforeChange = (days: CalendarDay[]) =>
    days.filter((day) => day < change.from);
  return {
    before: beforeChange(
      dueDaysBetween(change.before.cadence, first, change.from),
    ),
    inForce: beforeChange(dueDaysBetween(cadence, first, change.from)),
  };
}
