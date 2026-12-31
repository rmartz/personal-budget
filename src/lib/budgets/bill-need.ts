/**
 * What a month of a Bill's payments needs (#1321): the payments made, at the
 * amounts stored on them, and its due days not paid yet, at the amount in
 * force on each, with any still unpaid from the month before. So a changed
 * amount or schedule never changes what a payment already made cost.
 */
import { isDueDayPassedOver } from "@/lib/bills/due-payments";
import { type PaidDueDay, paymentsFor } from "@/lib/budgets/bill-payments";
import {
  type CadenceInForce,
  cadenceOn,
  isWritten,
  writtenDueDays,
} from "@/lib/budgets/bill-schedule";
import {
  laterChanges,
  nextPaymentCount,
} from "@/lib/budgets/later-payment-changes";
import {
  ownPaymentsOn,
  paymentChangeDays,
  paymentChangeOn,
} from "@/lib/budgets/payment-changes";
import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { goalBeforeChange } from "@/lib/goal-settings";
import {
  capChangeCents,
  type MonthChanges,
  periodsStartingIn,
} from "@/lib/schedule";

/** What a Bill's month needs, beside what its schedule alone says. */
export interface MonthNeed {
  /**
   * What payments not made yet cost beyond the schedule: last month's, and any
   * at a higher old amount, or one of their own, later months' included. The
   * cap, which reads only the schedule, leaves room for it.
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
  /**
   * What each month from this one on costs beyond its schedule, for its
   * payments changed by now (`laterChanges`). This month's is always 0: it is
   * in `offScheduleCents`.
   */
  changes: MonthChanges;
  /** How many payments next month has to make. */
  nextCount: number;
  /** The part of `offScheduleCents` for due days before it was created. */
  passedOverCents: number;
}

// Each Bill's last answer, good from one day to the day before another: a
// replay asks for every Bill on every day, and the answer changes only with a
// month, a payment, or a change of settings or of a payment. The replay never changes a Bill's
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
 * before the day it took over. It counts in its own month and in the next, so
 * neither leaves out one paid late. One the user changed by `date` counts as
 * they left it (`paymentChangeOn`, #1404): at its own amount, through the
 * month it was moved to or from the one it was moved up to, and not at all
 * once skipped.
 * `isDaySettled` is false while the payments made on `date` are still to pay.
 */
export function monthNeed(
  goal: BudgetLedgerSavingsGoal,
  { cadence, periodCents }: CadenceInForce,
  paid: readonly PaidDueDay[],
  date: CalendarDay,
  isDaySettled = true,
): MonthNeed {
  const lastNeed = LAST_NEEDS.get(goal);
  if (
    isDaySettled &&
    lastNeed !== undefined &&
    lastNeed.from <= date &&
    date < lastNeed.before &&
    lastNeed.paid === paid &&
    lastNeed.cadence === cadence &&
    lastNeed.periodCents === periodCents
  )
    return lastNeed.need;
  const month = calendarDayMonth(date);
  const payments = paymentsFor(paid, month);
  const made = payments.filter(
    (payment) => payment.date < date || (isDaySettled && payment.date === date),
  );
  const inMonth = made.filter(
    (payment) => calendarDayMonth(payment.date) === month,
  );
  const covered = new Set(made.map(({ dueOn }) => dueOn));
  const isUnpaid = (day: CalendarDay) =>
    !covered.has(day) && paymentChangeOn(goal, day, date)?.isSkipped !== true;
  const toPay = writtenDueDays(goal, cadence, date).filter(isUnpaid);
  const lastMonth = lastCalendarDayOfIsoMonth(shiftIsoMonth(month, -1));
  const last = cadenceOn(goal, lastMonth);
  const late =
    last === undefined
      ? []
      : writtenDueDays(goal, last.cadence, lastMonth).filter(isUnpaid);
  const own = ownPaymentsOn(goal, date).map((payment) => ({
    ...payment,
    isPaid: paid.some(
      (each) =>
        each.dueOn === payment.dueOn &&
        (each.date < date || (isDaySettled && each.date === date)),
    ),
  }));
  // Moved up to this month from a later one, or still to be made though the
  // schedule in force doesn't have its due day, or no longer looks back at it.
  const known = new Set([...late, ...toPay]);
  const moved = own
    .filter(
      ({ date: paidOn, dueOn, isPaid, isSkipped }) =>
        !isPaid &&
        !isSkipped &&
        !known.has(dueOn) &&
        (calendarDayMonth(dueOn) > month
          ? calendarDayMonth(paidOn) === month &&
            isWritten(goal, cadence, dueOn)
          : calendarDayMonth(paidOn) >= month),
    )
    .map(({ dueOn }) => dueOn);
  const costOn = (day: CalendarDay) => {
    // One made today and not settled yet costs what is stored on it.
    const today = payments.find(
      (payment) => payment.dueOn === day && payment.date === date,
    );
    if (today !== undefined) return today.cents;
    const changed = paymentChangeOn(goal, day, date);
    if (changed !== undefined) return changed.cents;
    if (day > date) return periodCents;
    // One moved to a later day keeps the amount it had: a new amount changes
    // only the payments due after the day it is set. A change on the day the
    // Bill was created isn't one: it always had the new amount.
    const then = day === goal.createdAt ? goal : goalBeforeChange(goal, day);
    return cadenceOn(then, day)?.periodCents ?? periodCents;
  };
  const cents =
    inMonth.reduce((sum, payment) => sum + payment.cents, 0) +
    [...late, ...moved, ...toPay].reduce((sum, day) => sum + costOn(day), 0);
  const changes = laterChanges(
    own.filter(({ dueOn }) => isWritten(goal, cadence, dueOn)),
    periodCents,
    month,
  );
  const beyondCapCents =
    [...late, ...moved].reduce((sum, day) => sum + costOn(day), 0) +
    capChangeCents(changes) +
    toPay.reduce((sum, day) => sum + Math.max(0, costOn(day) - periodCents), 0);
  const dueDays = periodsStartingIn(cadence, month);
  const need = {
    beyondCapCents,
    cents,
    changes,
    count: inMonth.length + late.length + moved.length + toPay.length,
    nextCount: nextPaymentCount(cadence, own, month),
    offScheduleCents: dueDays.length * periodCents - cents,
    passedOverCents:
      dueDays.filter((day) => isDueDayPassedOver(goal, day)).length *
      periodCents,
  };
  if (!isDaySettled) return need;
  const before = [
    ...payments.map((payment) => payment.date),
    ...Object.keys(goal.priorSettings ?? {}),
    ...paymentChangeDays(goal),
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
