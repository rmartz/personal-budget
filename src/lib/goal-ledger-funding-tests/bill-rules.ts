/**
 * What must hold of a Bill whatever happened to it before (#1376, #1358,
 * #1321). Each rule returns how a history breaks it, or undefined.
 */
import { projectedFromAfterEdit } from "@/lib/bills/edit-projection";
import { calendarDayMonth } from "@/lib/dates";
import {
  billOn,
  editBill,
} from "@/lib/goal-ledger-funding-tests/bill-fixtures";
import { makeDeposit } from "@/lib/goal-ledger-funding-tests/fixtures";
import {
  type BillHistory,
  stillToPay,
} from "@/lib/goal-ledger-funding-tests/random-bills";
import { addDays } from "@/lib/goal-ledger-funding-tests/random-histories";

type BillRule = (history: BillHistory) => string | undefined;

const CENT = 0.011;
const AMPLE = 50_000;

const differs = (actual: number, expected: number, what: string) =>
  Math.abs(actual - expected) < CENT
    ? undefined
    : `${what}: ${String(actual)}, not ${String(expected)}`;

const atLeast = (actual: number, least: number, what: string) =>
  actual > least - CENT
    ? undefined
    : `${what}: ${String(actual)}, below ${String(least)}`;

const lowered = ({ bill, lower, today }: BillHistory) =>
  editBill(bill, today, { periodAmount: lower });

/** The history with an ample deposit on its last day. */
const funded = ({ today, transactions }: BillHistory) => [
  ...transactions,
  makeDeposit(today, AMPLE),
];

/** `bill` holds the rest of this month's payments and all of next month's. */
function coversBothMonths(
  bill: BillHistory["bill"],
  transactions: BillHistory["transactions"],
  today: BillHistory["today"],
) {
  const { nextMonth, thisMonth } = stillToPay(bill, transactions, today);
  return atLeast(
    billOn(today, bill, transactions).holds,
    thisMonth + nextMonth,
    "holds",
  );
}

export const BILL_RULES: Record<string, BillRule> = {
  "changing its amount never changes the Ledger's total": (history) => {
    const cash = history.transactions.reduce(
      (sum, { amount, goalId }) =>
        sum + (goalId === undefined ? amount : -amount),
      0,
    );
    const { holds, unassigned } = billOn(
      history.today,
      lowered(history),
      history.transactions,
    );
    return differs(holds + unassigned, cash, "total");
  },

  "its target covers the month's payments": ({ bill, today, transactions }) => {
    const { facts, target } = billOn(today, bill, transactions);
    const paid = transactions
      .filter(
        ({ billDueOn, date }) =>
          billDueOn !== undefined &&
          calendarDayMonth(date) === calendarDayMonth(today),
      )
      .reduce((sum, { amount }) => sum + amount, 0);
    return atLeast(
      facts.heldBeforeAmount + target[0],
      paid + stillToPay(bill, transactions, today).thisMonth,
      "held and target",
    );
  },

  "an ample deposit covers this month and next": (history) =>
    coversBothMonths(history.bill, funded(history), history.today),

  "an ample deposit covers both months once lowered then raised": (history) => {
    const day = addDays(history.today, 1);
    const raised = editBill(lowered(history), day, {
      periodAmount: history.bill.periodAmount ?? 0,
    });
    return coversBothMonths(
      raised,
      [...funded(history), makeDeposit(day, AMPLE)],
      day,
    );
  },

  "a deposit never changes the month's target": (history) =>
    differs(
      billOn(history.today, history.bill, funded(history)).target[0],
      billOn(history.today, history.bill, history.transactions).target[0],
      "target",
    ),

  "lowering never adds money, nor leaves it owing": (history) => {
    const transactions = funded(history);
    const before = billOn(history.today, history.bill, transactions).holds;
    const after = billOn(history.today, lowered(history), transactions).holds;
    return (
      atLeast(before, after, "held before") ??
      atLeast(after, Math.min(0, before), "holds")
    );
  },

  "a lowered Bill that was fully funded takes no more": (history) => {
    const yesterday = addDays(history.today, -1);
    if (calendarDayMonth(yesterday) !== calendarDayMonth(history.today))
      return undefined;
    const bill = lowered(history);
    const transactions = [
      ...history.transactions,
      makeDeposit(yesterday, AMPLE),
    ];
    return differs(
      billOn(history.today, bill, [
        ...transactions,
        makeDeposit(history.today, AMPLE),
      ]).holds,
      billOn(history.today, bill, transactions).holds,
      "holds",
    );
  },

  // The day after, so that no deposit comes with it, and not on the 1st, when
  // money past the old cap would leave and the higher cap keeps it.
  "raising moves nothing": ({ bill, today, transactions }) => {
    const day = addDays(today, 1);
    if (day.endsWith("-01")) return undefined;
    const raised = editBill(bill, day, {
      periodAmount: (bill.periodAmount ?? 0) * 2,
    });
    return differs(
      billOn(day, raised, transactions).holds,
      billOn(day, bill, transactions).holds,
      "holds",
    );
  },

  "the Edit dialog projects from what the saved Bill does": (history) => {
    const { bill, lower, today, transactions } = history;
    if (bill.cadence === undefined) return "has no cadence";
    const before = billOn(today, bill, transactions);
    return differs(
      projectedFromAfterEdit(
        before.funded,
        before.facts,
        { cadence: bill.cadence, periodAmount: lower },
        today,
      ),
      billOn(today, lowered(history), transactions).facts.projectedFromAmount,
      "projects from",
    );
  },
};
