/**
 * The days a ledger's replay stops on though nothing may be recorded then
 * (`ledgerEventDays`): each month's 1st and each budget period's first day.
 */
import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
  isBudget,
} from "@/lib/firebase/schema/savings-goals";
import { goalSettingsOn, sameCadence } from "@/lib/goal-settings";
import { dueDaysBetween } from "@/lib/schedule";

/**
 * Adds the 1st of every month after the first event day's, through
 * `throughMonth` or the last event day's month, whichever is later.
 */
export function addMonthStarts(
  days: ReadonlyMap<CalendarDay, unknown>,
  dayOf: (date: CalendarDay) => unknown,
  throughMonth: string | undefined,
): void {
  const dates = [...days.keys()].sort();
  const first = dates[0];
  const last = dates.at(-1);
  if (first === undefined || last === undefined) return;
  const lastMonth =
    throughMonth === undefined || calendarDayMonth(last) > throughMonth
      ? calendarDayMonth(last)
      : throughMonth;
  for (
    let month = shiftIsoMonth(calendarDayMonth(first), 1);
    month <= lastMonth;
    month = shiftIsoMonth(month, 1)
  )
    dayOf(firstCalendarDayOfMonth(month));
}

/**
 * Adds the first day of every period of each budget with a cadence, never a
 * Bill, from the first event day through `throughDay` or the last event day,
 * whichever is later. Only the cadence in force on a day starts a period.
 */
export function addPeriodStarts(
  goals: readonly BudgetLedgerSavingsGoal[],
  days: ReadonlyMap<CalendarDay, unknown>,
  dayOf: (date: CalendarDay) => unknown,
  throughDay: CalendarDay | undefined,
): void {
  const dates = [...days.keys()].sort();
  const first = dates[0];
  const last = [...dates, throughDay ?? ""].sort().at(-1);
  if (first === undefined || last === undefined) return;
  for (const goal of goals) {
    if (!isBudget(goal) || isBill(goal)) continue;
    const from =
      goal.createdAt !== undefined && goal.createdAt > first
        ? goal.createdAt
        : first;
    for (const { cadence } of [
      goal,
      ...Object.values(goal.priorSettings ?? {}),
    ])
      if (cadence !== undefined)
        for (const day of dueDaysBetween(cadence, from, last))
          if (sameCadence(goalSettingsOn(goal, day).cadence, cadence))
            dayOf(day);
  }
}
