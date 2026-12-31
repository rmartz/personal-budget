/**
 * What the payments a user changed (#1404) make the months after this one
 * cost, beside what the schedule alone says.
 */
import type { OwnPayment } from "@/lib/budgets/payment-changes";
import {
  type CalendarDay,
  calendarDayMonth,
  isoMonthsBetween,
  shiftIsoMonth,
} from "@/lib/dates";
import {
  type Cadence,
  type MonthChanges,
  periodsStartingIn,
} from "@/lib/schedule";

/** A changed payment, and whether it has been made. */
interface ChangedPayment extends OwnPayment {
  dueOn: CalendarDay;
  isPaid: boolean;
  /**
   * The schedule in force has its due day. One made early, then put off after
   * a new schedule began, is still to pay but costs beyond that schedule.
   */
  isScheduled: boolean;
}

// Shared, since most Bills have no changed payment.
const NO_CHANGES: MonthChanges = [];

/** The month a payment is saved for: one moved later keeps its due month. */
function monthSavedFor({ date, dueOn }: ChangedPayment): string {
  return calendarDayMonth(date < dueOn ? date : dueOn);
}

/**
 * What each month from `month` on costs beyond its schedule, in cents, the
 * first always 0 (`MonthNeed.changes`). A payment due in a later month costs
 * that month its own amount instead of the Bill's, or nothing once it is
 * skipped or made early. One moved to an earlier month costs that one.
 */
export function laterChanges(
  payments: readonly ChangedPayment[],
  periodCents: number,
  month: string,
): MonthChanges {
  const later = payments.filter(({ dueOn }) => calendarDayMonth(dueOn) > month);
  if (later.length === 0) return NO_CHANGES;
  const changes: number[] = [];
  const add = (to: string, cents: number) => {
    const offset = isoMonthsBetween(month, to);
    while (changes.length <= offset) changes.push(0);
    changes[offset] = (changes[offset] ?? 0) + cents;
  };
  for (const payment of later) {
    if (payment.isScheduled) add(calendarDayMonth(payment.dueOn), -periodCents);
    const savedFor = monthSavedFor(payment);
    if (!payment.isSkipped && !payment.isPaid && savedFor > month)
      add(savedFor, payment.cents);
  }
  return changes;
}

/** How many payments the month after `month` has to make. */
export function nextPaymentCount(
  cadence: Cadence,
  payments: readonly ChangedPayment[],
  month: string,
): number {
  const next = shiftIsoMonth(month, 1);
  const dueDays = periodsStartingIn(cadence, next);
  const gone = payments.filter(
    (payment) =>
      dueDays.includes(payment.dueOn) &&
      (payment.isPaid || payment.isSkipped || monthSavedFor(payment) < next),
  );
  const added = payments.filter(
    (payment) =>
      !dueDays.includes(payment.dueOn) &&
      !payment.isPaid &&
      !payment.isSkipped &&
      monthSavedFor(payment) === next,
  );
  return dueDays.length - gone.length + added.length;
}
