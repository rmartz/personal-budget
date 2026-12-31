/**
 * What a month of a Bill's payments needs (#1321): the payments made, at the
 * amounts stored on them, and its due days not paid yet, at the amount in
 * force. So a changed amount or schedule never changes what a payment already
 * made cost.
 */
import { isDueDayPassedOver } from "@/lib/bills/due-payments";
import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
  lastCalendarDayOfIsoMonth,
} from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { goalSettingsOn, sameCadence } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { type Cadence, dueDaysBetween } from "@/lib/schedule";

/** One payment of a Bill: the due day it is for, and when it was paid. */
export interface PaidDueDay {
  cents: number;
  date: CalendarDay;
  dueOn: CalendarDay;
}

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

/** Each Bill's payments among `transactions`, by the Bill's id. */
export function paidDueDays(
  transactions: readonly BudgetLedgerTransaction[],
): Map<string, PaidDueDay[]> {
  const paid = new Map<string, PaidDueDay[]>();
  for (const { amount, billDueOn, date, goalId } of transactions) {
    if (billDueOn === undefined || goalId === undefined) continue;
    const own = paid.get(goalId) ?? [];
    own.push({ cents: dollarsToWholeCents(amount), date, dueOn: billDueOn });
    paid.set(goalId, own);
  }
  return paid;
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

/** What a Bill's month needs, beside what its schedule alone says. */
export interface MonthNeed {
  /** What the month needs, in cents. */
  cents: number;
  /** How many payments that is, made or to come. */
  count: number;
  /**
   * The schedule's cost less `cents`: what the projection, which reads only
   * the schedule, is told the Bill already holds. Below zero when the month
   * costs more than its schedule.
   */
  offScheduleCents: number;
  /** The part of `offScheduleCents` for due days before it was created. */
  passedOverCents: number;
}

/**
 * What the month of `date` needs, from the payments `paid` by then. A due day
 * with no payment still counts, unless none is ever written for it: one
 * before the Bill was created (`isDueDayPassedOver`), or one of a new schedule
 * before the day it took over. A payment the user skipped counts too, so a
 * month is never understated.
 */
export function monthNeed(
  goal: BudgetLedgerSavingsGoal,
  { cadence, periodCents }: CadenceInForce,
  paid: readonly PaidDueDay[],
  date: CalendarDay,
): MonthNeed {
  const month = calendarDayMonth(date);
  const made = paid.filter((payment) => payment.date <= date);
  const inMonth = made.filter(
    (payment) => calendarDayMonth(payment.date) === month,
  );
  const covered = new Set(made.map(({ dueOn }) => dueOn));
  const changedOn = scheduleChangedOn(goal, cadence, date);
  const dueDays = dueDaysBetween(
    cadence,
    firstCalendarDayOfMonth(month),
    lastCalendarDayOfIsoMonth(month),
  );
  const passedOver = dueDays.filter((day) => isDueDayPassedOver(goal, day));
  const toPay = dueDays.filter(
    (day) =>
      !covered.has(day) &&
      !passedOver.includes(day) &&
      (changedOn === undefined || day >= changedOn),
  );
  const cents =
    inMonth.reduce((sum, payment) => sum + payment.cents, 0) +
    toPay.length * periodCents;
  return {
    cents,
    count: inMonth.length + toPay.length,
    offScheduleCents: dueDays.length * periodCents - cents,
    passedOverCents: passedOver.length * periodCents,
  };
}
