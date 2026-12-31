/**
 * What a month of a Bill's payments needs (#1321): the payments made, at the
 * amounts stored on them, and its due days not paid yet, at the amount in
 * force on each, with any still unpaid from the month before. So a changed
 * amount or schedule never changes what a payment already made cost.
 */
import { isDueDayPassedOver } from "@/lib/bills/due-payments";
import { type PaidDueDay, paymentsFor } from "@/lib/budgets/bill-payments";
import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  goalBeforeChange,
  goalSettingsOn,
  sameCadence,
} from "@/lib/goal-settings";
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

/** What a Bill's month needs, beside what its schedule alone says. */
export interface MonthNeed {
  /**
   * What payments not made yet cost beyond the schedule: last month's, and any
   * at a higher old amount. The cap, which reads only the schedule, leaves
   * room for it.
   */
  beyondCapCents: number;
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

/** The due days of `cadence` in the month of `date` a payment is written for. */
function writtenDueDays(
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

// Each Bill's last answer, good from one day to the day before another: a
// replay asks for every Bill on every day, and the answer changes only with a
// month, a payment or a change of settings. The replay never changes a Bill's
// record or its list of payments, only makes new ones.
const LAST_NEEDS = new WeakMap<
  BudgetLedgerSavingsGoal,
  CadenceInForce & {
    before: CalendarDay;
    from: CalendarDay;
    need: MonthNeed;
    paid: readonly PaidDueDay[];
  }
>();

/**
 * What the month of `date` needs, from the payments `paid` by then. A due day
 * with no payment still counts, unless none is ever written for it: one
 * before the Bill was created (`isDueDayPassedOver`), or one of a new schedule
 * before the day it took over. The replay reads only payments already made, so
 * it can't tell one the user skipped from one moved to a later day. Either
 * counts in its own month and in the next, at the amount it had, so neither
 * month leaves it out.
 * `isDaySettled` is false while the payments made on `date` are still to pay.
 */
export function monthNeed(
  goal: BudgetLedgerSavingsGoal,
  { cadence, periodCents }: CadenceInForce,
  paid: readonly PaidDueDay[],
  date: CalendarDay,
  isDaySettled = true,
): MonthNeed {
  const known = LAST_NEEDS.get(goal);
  if (
    isDaySettled &&
    known !== undefined &&
    known.from <= date &&
    date < known.before &&
    known.paid === paid &&
    known.cadence === cadence &&
    known.periodCents === periodCents
  )
    return known.need;
  const month = calendarDayMonth(date);
  const payments = paymentsFor(paid, month);
  const made = payments.filter(
    (payment) => payment.date < date || (isDaySettled && payment.date === date),
  );
  const inMonth = made.filter(
    (payment) => calendarDayMonth(payment.date) === month,
  );
  const covered = new Set(made.map(({ dueOn }) => dueOn));
  const isUnpaid = (day: CalendarDay) => !covered.has(day);
  const toPay = writtenDueDays(goal, cadence, date).filter(isUnpaid);
  const lastMonth = lastCalendarDayOfIsoMonth(shiftIsoMonth(month, -1));
  const last = cadenceOn(goal, lastMonth);
  const late =
    last === undefined
      ? []
      : writtenDueDays(goal, last.cadence, lastMonth).filter(isUnpaid);
  const costOn = (day: CalendarDay) => {
    // One made today and not settled yet costs what is stored on it.
    const today = payments.find(
      (payment) => payment.dueOn === day && payment.date === date,
    );
    if (today !== undefined) return today.cents;
    if (day > date) return periodCents;
    // One moved to a later day keeps the amount it had: a new amount changes
    // only the payments due after the day it is set. A change on the day the
    // Bill was created isn't one: it always had the new amount.
    const then = day === goal.createdAt ? goal : goalBeforeChange(goal, day);
    return cadenceOn(then, day)?.periodCents ?? periodCents;
  };
  const cents =
    inMonth.reduce((sum, payment) => sum + payment.cents, 0) +
    [...late, ...toPay].reduce((sum, day) => sum + costOn(day), 0);
  const beyondCapCents =
    late.reduce((sum, day) => sum + costOn(day), 0) +
    toPay.reduce((sum, day) => sum + Math.max(0, costOn(day) - periodCents), 0);
  const dueDays = periodsStartingIn(cadence, month);
  const need = {
    beyondCapCents,
    cents,
    count: inMonth.length + late.length + toPay.length,
    offScheduleCents: dueDays.length * periodCents - cents,
    passedOverCents:
      dueDays.filter((day) => isDueDayPassedOver(goal, day)).length *
      periodCents,
  };
  if (!isDaySettled) return need;
  const before = [
    ...payments.map((payment) => payment.date),
    ...Object.keys(goal.priorSettings ?? {}),
  ].reduce(
    (next, day) => (day > date && day < next ? day : next),
    firstCalendarDayOfMonth(shiftIsoMonth(month, 1)),
  );
  LAST_NEEDS.set(goal, {
    before,
    cadence,
    from: date,
    need,
    paid,
    periodCents,
  });
  return need;
}
