/**
 * What a month of a Bill's payments needs (#1321): the payments made, at the
 * amounts stored on them, and its due days not paid yet, at the amount in
 * force on each, with any still unpaid from the month before. So a changed
 * amount or schedule never changes what a payment already made cost.
 */
import { isDueDayPassedOver } from "@/lib/bills/due-payments";
import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  goalBeforeChange,
  goalSettingsOn,
  sameCadence,
} from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { type Cadence, periodsStartingIn } from "@/lib/schedule";

/** One payment of a Bill: the due day it is for, and when it was paid. */
export interface PaidDueDay {
  cents: number;
  date: CalendarDay;
  dueOn: CalendarDay;
}

/** The payments of a Bill that has made none, one list for `monthNeed`. */
export const NO_PAYMENTS: readonly PaidDueDay[] = [];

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

// By list, the payments each month's need reads: those made in it, and those
// for its due days or the month before's.
const BY_MONTH = new WeakMap<
  readonly PaidDueDay[],
  ReadonlyMap<string, readonly PaidDueDay[]>
>();

function paymentsFor(
  paid: readonly PaidDueDay[],
  month: string,
): readonly PaidDueDay[] {
  const known = BY_MONTH.get(paid);
  if (known !== undefined) return known.get(month) ?? NO_PAYMENTS;
  const byMonth = new Map<string, PaidDueDay[]>();
  for (const payment of paid) {
    const dueIn = calendarDayMonth(payment.dueOn);
    for (const each of new Set([
      calendarDayMonth(payment.date),
      dueIn,
      shiftIsoMonth(dueIn, 1),
    ]))
      byMonth.set(each, [...(byMonth.get(each) ?? []), payment]);
  }
  BY_MONTH.set(paid, byMonth);
  return byMonth.get(month) ?? NO_PAYMENTS;
}

// Each Bill's last answer, good from one day to the day before another: a
// replay asks for every Bill on every day, and the answer changes only with a
// month, a payment or a change of settings.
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
 * before the day it took over. The replay can't tell a payment the user
 * skipped from one moved to a later day, so either counts in its own month
 * and in the next, at the amount it had: neither month is understated.
 * `isDaySettled` is false while the payments made on `date` are still to pay.
 */
export function monthNeed(
  goal: BudgetLedgerSavingsGoal,
  { cadence, periodCents }: CadenceInForce,
  paid: readonly PaidDueDay[],
  date: CalendarDay,
  isDaySettled = true,
): MonthNeed {
  const last = LAST_NEEDS.get(goal);
  if (
    isDaySettled &&
    last !== undefined &&
    last.from <= date &&
    date < last.before &&
    last.paid === paid &&
    last.cadence === cadence &&
    last.periodCents === periodCents
  )
    return last.need;
  const month = calendarDayMonth(date);
  const known = paymentsFor(paid, month);
  const made = known.filter(
    (payment) => payment.date < date || (isDaySettled && payment.date === date),
  );
  const inMonth = made.filter(
    (payment) => calendarDayMonth(payment.date) === month,
  );
  const covered = new Set(made.map(({ dueOn }) => dueOn));
  const isUnpaid = (day: CalendarDay) => !covered.has(day);
  const toPay = writtenDueDays(goal, cadence, date).filter(isUnpaid);
  const lastMonth = lastCalendarDayOfIsoMonth(shiftIsoMonth(month, -1));
  const then = cadenceOn(goal, lastMonth);
  const late =
    then === undefined
      ? []
      : writtenDueDays(goal, then.cadence, lastMonth).filter(isUnpaid);
  // One moved to a later day keeps the amount it had: a new amount changes
  // only the payments due after the day it is set.
  const costOn = (day: CalendarDay) =>
    day <= date
      ? (cadenceOn(goalBeforeChange(goal, day), day)?.periodCents ??
        periodCents)
      : periodCents;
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
    ...known.map((payment) => payment.date),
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
