/** Which days a Bill's payments fall due on, and at what amount (#1321). */
import { isDueDayPassedOver } from "@/lib/bills/due-payments";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { goalSettingsOn, sameCadence } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { type Cadence, periodsStartingIn } from "@/lib/schedule";

/** A record's cadence in force on a day, with its period amount in cents. */
export interface CadenceInForce {
  cadence: Cadence;
  periodCents: number;
}

/** The record's cadence on `date`, or undefined on a monthly budget. */
export function cadenceOn(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
): CadenceInForce | undefined {
  const { cadence, periodAmount } = goalSettingsOn(goal, date);
  if (cadence === undefined || periodAmount === undefined) return undefined;
  return { cadence, periodCents: dollarsToWholeCents(periodAmount) };
}

/** The last day in the month of `date`, by then, that `cadence` took over. */
function scheduleChangedOn(
  { priorSettings = {} }: Pick<BudgetLedgerSavingsGoal, "priorSettings">,
  cadence: Cadence,
  date: CalendarDay,
): CalendarDay | undefined {
  return Object.keys(priorSettings)
    .filter(
      (day) =>
        calendarDayMonth(day) === calendarDayMonth(date) &&
        day <= date &&
        priorSettings[day]?.cadence !== undefined &&
        !sameCadence(priorSettings[day].cadence, cadence),
    )
    .sort()
    .at(-1);
}

/** Whether `dueOn` is a due day of `cadence` a payment is written for. */
export function isWritten(
  goal: BudgetLedgerSavingsGoal,
  cadence: Cadence,
  dueOn: CalendarDay,
): boolean {
  return (
    periodsStartingIn(cadence, calendarDayMonth(dueOn)).includes(dueOn) &&
    !isDueDayPassedOver(goal, dueOn)
  );
}

/** The due days of `cadence` in the month of `date` a payment is written for. */
export function writtenDueDays(
  goal: BudgetLedgerSavingsGoal,
  cadence: Cadence,
  date: CalendarDay,
): CalendarDay[] {
  const changedOn = scheduleChangedOn(goal, cadence, date);
  return periodsStartingIn(cadence, calendarDayMonth(date)).filter(
    (day) =>
      !isDueDayPassedOver(goal, day) &&
      (changedOn === undefined || day >= changedOn),
  );
}
