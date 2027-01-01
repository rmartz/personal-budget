/**
 * What must hold of a Bill once a payment still to come is given another
 * amount, moved or skipped (#1404), whatever happened to it before.
 */
import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  billOn,
  changePayment,
  editBill,
  skipPayment,
} from "@/lib/goal-ledger-funding-tests/bill-fixtures";
import {
  AMPLE,
  atLeast,
  type BillRule,
  differs,
  dollars,
} from "@/lib/goal-ledger-funding-tests/bill-rules";
import { makeDeposit } from "@/lib/goal-ledger-funding-tests/fixtures";
import {
  type BillHistory,
  stillToPay,
} from "@/lib/goal-ledger-funding-tests/random-bills";
import {
  addDays,
  randomFrom,
} from "@/lib/goal-ledger-funding-tests/random-histories";
import { dueDaysBetween } from "@/lib/schedule";

/** A payment changed the day after a history, and what each change makes. */
interface PaymentCase {
  amount: number;
  day: CalendarDay;
  dueOn: CalendarDay;
  /** What the Bill has to pay this month and next, before the change. */
  toPay: number;
  /** At an amount of its own. */
  at: (amount: number) => BudgetLedgerSavingsGoal;
  movedTo: (date: CalendarDay) => BudgetLedgerSavingsGoal;
  skipped: BudgetLedgerSavingsGoal;
}

/** Undefined with no payment to change, or on the 1st, when caps move money. */
function paymentCase(history: BillHistory): PaymentCase | undefined {
  const { bill, moved, seed, today, transactions } = history;
  const day = addDays(today, 1);
  const { cadence, periodAmount: amount } = bill;
  if (cadence === undefined || amount === undefined || day.endsWith("-01"))
    return undefined;
  const dueDays = dueDaysBetween(
    cadence,
    addDays(day, 1),
    lastCalendarDayOfIsoMonth(shiftIsoMonth(calendarDayMonth(day), 1)),
  ).filter((due) => !transactions.some(({ billDueOn }) => billDueOn === due));
  const dueOn = dueDays[randomFrom(seed + 7).int(0, dueDays.length - 1)];
  if (dueOn === undefined) return undefined;
  const { nextMonth, thisMonth } = stillToPay(bill, transactions, day);
  return {
    amount,
    at: (own) => changePayment(bill, dueOn, day, { amount: own, date: dueOn }),
    day,
    dueOn,
    movedTo: (date) => changePayment(bill, dueOn, day, { amount, date }),
    skipped: skipPayment(bill, dueOn, day),
    toPay: nextMonth + thisMonth + dollars(moved),
  };
}

const onCase =
  (
    rule: (changed: PaymentCase, history: BillHistory) => ReturnType<BillRule>,
  ): BillRule =>
  (history) => {
    const changed = paymentCase(history);
    return changed && rule(changed, history);
  };

/** `history`'s transactions with an ample deposit the day before `day`. */
const fundedBefore = ({ transactions }: BillHistory, day: CalendarDay) => [
  ...transactions,
  makeDeposit(addDays(day, -1), AMPLE),
];

export const PAYMENT_RULES: Record<string, BillRule> = {
  "raising a payment moves nothing": onCase(({ amount, at, day }, history) =>
    differs(
      billOn(day, at(amount * 2), history.transactions).holds,
      billOn(day, history.bill, history.transactions).holds,
      "holds",
    ),
  ),

  "raising a payment keeps what the Bill began the month with": onCase(
    ({ amount, at, day }, { bill, transactions }) =>
      differs(
        billOn(day, at(amount * 2), transactions).facts.heldBeforeAmount,
        billOn(day, bill, transactions).facts.heldBeforeAmount,
        "held before",
      ),
  ),

  "moving a payment moves nothing": onCase(
    ({ day, dueOn, movedTo }, history) => {
      const { bill } = history;
      for (const transactions of [
        history.transactions,
        fundedBefore(history, day),
      ])
        for (const date of [addDays(day, 1), addDays(dueOn, 40)]) {
          const why = differs(
            billOn(day, movedTo(date), transactions).holds,
            billOn(day, bill, transactions).holds,
            `holds, moved to ${date}`,
          );
          if (why !== undefined) return why;
        }
      return undefined;
    },
  ),

  "skipping a payment gives back at most its amount": onCase(
    ({ amount, day, skipped }, history) => {
      const transactions = fundedBefore(history, day);
      const before = billOn(day, history.bill, transactions).holds;
      const after = billOn(day, skipped, transactions).holds;
      return (
        atLeast(before, after, "held before") ??
        atLeast(after, before - amount, "holds")
      );
    },
  ),

  "skipping a payment keeps what the others need": onCase(
    ({ amount, day, skipped, toPay }, history) =>
      atLeast(
        billOn(day, skipped, fundedBefore(history, day)).holds,
        toPay - amount,
        "holds",
      ),
  ),

  "an ample deposit covers a payment at its own amount": onCase(
    ({ amount, at, day, toPay }, { transactions }) =>
      [amount * 3, amount / 2]
        .map((own) =>
          atLeast(
            billOn(day, at(own), [...transactions, makeDeposit(day, AMPLE)])
              .holds,
            toPay - amount + own,
            `holds, at ${String(own)}`,
          ),
        )
        .find((why) => why !== undefined),
  ),

  "lowering the Bill keeps a payment's own amount": onCase(
    ({ amount, at, day }, history) => {
      const next = addDays(day, 1);
      if (calendarDayMonth(next) !== calendarDayMonth(day)) return undefined;
      const transactions = [...history.transactions, makeDeposit(day, AMPLE)];
      const lowered = editBill(at(amount * 2), next, {
        periodAmount: history.lower,
      });
      // One due on the day after is made at its own amount, so still to pay.
      const others = dueDaysBetween(
        history.bill.cadence ?? { anchorOn: next, every: 1, unit: "month" },
        addDays(next, 1),
        lastCalendarDayOfIsoMonth(shiftIsoMonth(calendarDayMonth(day), 1)),
      ).filter(
        (due) =>
          due !== Object.keys(lowered.paymentChanges ?? {})[0] &&
          !transactions.some(({ billDueOn }) => billDueOn === due),
      );
      return atLeast(
        billOn(next, lowered, transactions).holds,
        amount * 2 + others.length * history.lower + dollars(history.moved),
        "holds",
      );
    },
  ),

  "a changed payment never changes the Ledger's total": onCase(
    ({ amount, at, day, dueOn, movedTo, skipped }, { transactions }) => {
      const cash = transactions.reduce(
        (sum, { amount: each, goalId }) =>
          sum + (goalId === undefined ? each : -each),
        0,
      );
      return [at(amount / 2), movedTo(addDays(dueOn, 40)), skipped]
        .map((bill) => {
          const { holds, unassigned } = billOn(day, bill, transactions);
          return differs(holds + unassigned, cash, "total");
        })
        .find((why) => why !== undefined);
    },
  ),

  "next month still covers its payments after a skip": onCase(
    ({ amount, day, dueOn, skipped }, { bill, moved, transactions }) => {
      const first = firstCalendarDayOfMonth(
        shiftIsoMonth(calendarDayMonth(day), 1),
      );
      // The rest of this month is left unpaid, so it is late: ask for no more
      // than next month's own.
      const { thisMonth } = stillToPay(bill, transactions, addDays(first, -1));
      const inMonth = dueDaysBetween(
        bill.cadence ?? { anchorOn: first, every: 1, unit: "month" },
        first,
        lastCalendarDayOfIsoMonth(calendarDayMonth(first)),
      ).filter((due) => due !== dueOn);
      return moved.length > 0
        ? undefined
        : atLeast(
            billOn(first, skipped, [...transactions, makeDeposit(first, AMPLE)])
              .holds,
            thisMonth + inMonth.length * amount,
            "holds",
          );
    },
  ),
};
