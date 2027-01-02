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
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { capCents } from "@/lib/schedule";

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

const dollars = (transactions: BillHistory["transactions"]) =>
  transactions.reduce((sum, { amount }) => sum + amount, 0);

/** The history with an ample deposit on its last day. */
const funded = ({ today, transactions }: BillHistory) => [
  ...transactions,
  makeDeposit(today, AMPLE),
];

/**
 * `bill` holds the rest of this month's payments, all of next month's and the
 * ones moved to a later day.
 */
function coversBothMonths(
  { bill, moved }: Pick<BillHistory, "bill" | "moved">,
  transactions: BillHistory["transactions"],
  today: BillHistory["today"],
) {
  const { nextMonth, thisMonth } = stillToPay(bill, transactions, today);
  return atLeast(
    billOn(today, bill, transactions).holds,
    thisMonth + nextMonth + dollars(moved),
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

  "its target covers the month's payments": (history) => {
    const { bill, moved, today, transactions } = history;
    // One moved past the month's end is the next month's to pay too.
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
      paid + dollars(moved) + stillToPay(bill, transactions, today).thisMonth,
      "held and target",
    );
  },

  "an ample deposit covers this month and next": (history) =>
    coversBothMonths(history, funded(history), history.today),

  "lowering keeps what is still to pay": (history) => {
    const day = addDays(history.today, 1);
    if (calendarDayMonth(day) !== calendarDayMonth(history.today))
      return undefined;
    const bill = editBill(history.bill, day, { periodAmount: history.lower });
    return coversBothMonths({ ...history, bill }, funded(history), day);
  },

  "lowering keeps the money until a moved payment is made": (history) => {
    const day = addDays(history.today, 1);
    const paidOn = history.moved
      .map(({ date }) => date)
      .sort()
      .at(-1);
    if (
      paidOn === undefined ||
      paidOn <= day ||
      calendarDayMonth(paidOn) !== calendarDayMonth(history.today)
    )
      return undefined;
    const bill = editBill(history.bill, day, { periodAmount: history.lower });
    return coversBothMonths(
      { bill, moved: [] },
      [...funded(history), ...history.moved],
      paidOn,
    );
  },

  "one corrected the day it was created is like one created that way": (
    history,
  ) => {
    const { createdAt = history.today, priority } = history.bill;
    const bill = lowered(history);
    const corrected = {
      ...bill,
      priorSettings: {
        ...bill.priorSettings,
        [createdAt]: {
          cadence: { anchorOn: createdAt, every: 1, unit: "month" as const },
          periodAmount: 1000,
          priority,
        },
      },
    };
    const transactions = funded(history);
    return differs(
      billOn(history.today, corrected, transactions).holds,
      billOn(history.today, bill, transactions).holds,
      "holds",
    );
  },

  "what it held and collected adds up to its funding": (history) => {
    const bill = lowered(history);
    const month = calendarDayMonth(history.today);
    const { facts, funded: replayed } = billOn(
      history.today,
      bill,
      history.transactions,
    );
    const paidBefore = history.transactions
      .filter(
        ({ billDueOn, date }) =>
          billDueOn !== undefined && calendarDayMonth(date) < month,
      )
      .reduce((sum, { amount }) => sum + amount, 0);
    const collected = (replayed.collected ?? [])
      .filter((each) => each.month >= month)
      .reduce((sum, { amount }) => sum + amount, 0);
    return differs(
      facts.heldBeforeAmount + collected,
      replayed.fundedAmount - paidBefore,
      "held and collected",
    );
  },

  "an ample deposit covers both months once lowered then raised": (history) => {
    const day = addDays(history.today, 1);
    const raised = editBill(lowered(history), day, {
      periodAmount: history.bill.periodAmount ?? 0,
    });
    return coversBothMonths(
      { ...history, bill: raised },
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

  // A change that day is how the Bill was set up, so nothing is given back.
  // The form never lets it open with more than its cap.
  "the Edit dialog matches the saved Bill on the day it is created": ({
    bill: { priorSettings: _, ...bill },
    lower,
    transactions,
  }) => {
    const { cadence, createdAt: day, periodAmount = 0 } = bill;
    if (cadence === undefined || day === undefined) return "has no cadence";
    if (
      dollarsToWholeCents(bill.openingAmount ?? 0) >
      capCents(cadence, dollarsToWholeCents(periodAmount))
    )
      return undefined;
    const byThen = transactions.filter(({ date }) => date <= day);
    const before = billOn(day, bill, byThen);
    return [lower, periodAmount * 2]
      .map((amount) =>
        differs(
          projectedFromAfterEdit(
            before.funded,
            before.facts,
            { cadence, periodAmount: amount },
            day,
          ),
          billOn(day, editBill(bill, day, { periodAmount: amount }), byThen)
            .facts.projectedFromAmount,
          `at ${String(amount)}, projects from`,
        ),
      )
      .find((why) => why !== undefined);
  },
};
