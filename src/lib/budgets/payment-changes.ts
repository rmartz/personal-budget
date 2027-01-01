/**
 * What the changes a user made to a Bill's payments (#1404) say on each day of
 * the ledger replay. A change counts only from the day it was made.
 */
import type { CalendarDay } from "@/lib/dates";
import type {
  BillPaymentChange,
  BillPaymentHistory,
  BudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

type WithPaymentChanges = Pick<BudgetLedgerSavingsGoal, "paymentChanges">;

/** A payment with an amount and day of its own, in cents. */
export interface OwnPayment {
  cents: number;
  date: CalendarDay;
  isSkipped: boolean;
}

// After every day a change can have.
const LATEST_DAY: CalendarDay = "9999-12-31";

/**
 * The last change of a payment's `history` made by the end of `day`, or of all
 * of it.
 */
export function lastPaymentChange(
  history: BillPaymentHistory | undefined,
  day = LATEST_DAY,
): BillPaymentChange | undefined {
  const changedOn = Object.keys(history ?? {})
    .filter((each) => each <= day)
    .sort()
    .at(-1);
  return changedOn === undefined ? undefined : history?.[changedOn];
}

/**
 * The payment of `goal` due on `dueOn` as it stood on `day`, or stands after
 * every change; undefined while it follows the Bill.
 */
export function paymentChangeOn(
  { paymentChanges }: WithPaymentChanges,
  dueOn: CalendarDay,
  day = LATEST_DAY,
): OwnPayment | undefined {
  const change = lastPaymentChange(paymentChanges?.[dueOn], day);
  return change === undefined || "followsBill" in change
    ? undefined
    : {
        cents: dollarsToWholeCents(change.amount),
        date: change.date,
        isSkipped: change.skipped !== undefined,
      };
}

/** Every payment of `goal` with an amount or day of its own on `day`. */
export function ownPaymentsOn(
  goal: WithPaymentChanges,
  day: CalendarDay,
): (OwnPayment & { dueOn: CalendarDay })[] {
  return Object.keys(goal.paymentChanges ?? {}).flatMap((dueOn) => {
    const payment = paymentChangeOn(goal, dueOn, day);
    return payment === undefined ? [] : [{ ...payment, dueOn }];
  });
}

/** Every day a payment of `goal` was changed, some more than once. */
export function paymentChangeDays({
  paymentChanges = {},
}: WithPaymentChanges): CalendarDay[] {
  return Object.values(paymentChanges).flatMap((history) =>
    Object.keys(history),
  );
}

/** `goal` with only the changes to its payments made before `day`. */
export function withPaymentChangesBefore<T extends WithPaymentChanges>(
  goal: T,
  day: CalendarDay,
): T {
  if (goal.paymentChanges === undefined) return goal;
  return {
    ...goal,
    paymentChanges: Object.fromEntries(
      Object.entries(goal.paymentChanges).map(([dueOn, history]) => [
        dueOn,
        Object.fromEntries(
          Object.entries(history).filter(([changedOn]) => changedOn < day),
        ),
      ]),
    ),
  };
}

/**
 * How much less the payments changed on `day` cost than before, in cents: all
 * of a skipped one. 0 when they cost as much or more, as one moved does.
 * `billCentsFor` is what the Bill said the payment due on a day was before
 * `day`. One removed once made cost what it was made at.
 */
export function paymentDropCents(
  goal: WithPaymentChanges,
  day: CalendarDay,
  billCentsFor: (dueOn: CalendarDay) => number,
): number {
  const before = withPaymentChangesBefore(goal, day);
  const costs = (each: OwnPayment | undefined, dueOn: CalendarDay) =>
    each === undefined ? billCentsFor(dueOn) : each.isSkipped ? 0 : each.cents;
  const drop = Object.entries(goal.paymentChanges ?? {})
    .filter(([, history]) => history[day] !== undefined)
    .reduce((sum, [dueOn]) => {
      const now = paymentChangeOn(goal, dueOn, day);
      const cost =
        now?.isSkipped === true && now.date <= day
          ? now.cents
          : costs(paymentChangeOn(before, dueOn, day), dueOn);
      return sum + cost - costs(now, dueOn);
    }, 0);
  return Math.max(0, drop);
}
