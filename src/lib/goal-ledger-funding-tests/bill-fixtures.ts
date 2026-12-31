import { type BillRowFacts, billRowFacts } from "@/lib/bills/bill-row";
import { monthlyTargets } from "@/lib/budgets/monthly-targets";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BillPaymentChange,
  type BudgetLedgerSavingsGoal,
  type FundedBudget,
  splitBudgets,
} from "@/lib/firebase/schema/savings-goals";
import { withGoalFunding } from "@/lib/funded-savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import { withSettingsRecorded } from "@/lib/goal-settings";
import type { Cadence } from "@/lib/schedule";

export const everyMonths = (anchorOn: CalendarDay, every = 1): Cadence => ({
  anchorOn,
  every,
  unit: "month",
});

export function makeBill(
  overrides: Partial<BudgetLedgerSavingsGoal>,
): BudgetLedgerSavingsGoal {
  const bill = makeGoal({
    bill: { isFixed: true, nextDueOn: "2099-01-01" },
    createdAt: "2026-12-01",
    id: "bill",
    refills: true,
    ...overrides,
  });
  delete bill.targetAmount;
  return bill;
}

/** The Bill's payment for `dueOn`, made that day. */
export const payBill = (dueOn: CalendarDay, amount: number) => ({
  ...makeGoalPurchase("bill", dueOn, amount),
  billDueOn: dueOn,
});

/** `bill` as an edit saved on `day` leaves it. */
export const editBill = (
  bill: BudgetLedgerSavingsGoal,
  day: CalendarDay,
  edit: { cadence?: Cadence; periodAmount?: number },
): BudgetLedgerSavingsGoal =>
  withSettingsRecorded(bill, { ...bill, ...edit }, day);

/** `bill` with its payment due on `dueOn` changed on `day` (#1404). */
export const changePayment = (
  bill: BudgetLedgerSavingsGoal,
  dueOn: CalendarDay,
  day: CalendarDay,
  change: BillPaymentChange,
): BudgetLedgerSavingsGoal => ({
  ...bill,
  paymentChanges: {
    ...bill.paymentChanges,
    [dueOn]: { ...bill.paymentChanges?.[dueOn], [day]: change },
  },
});

/** `bill` with its payment due on `dueOn` skipped on `day`. */
export const skipPayment = (
  bill: BudgetLedgerSavingsGoal,
  dueOn: CalendarDay,
  day: CalendarDay,
): BudgetLedgerSavingsGoal =>
  changePayment(bill, dueOn, day, {
    amount: bill.periodAmount ?? 0,
    date: dueOn,
    skipped: { description: bill.name },
  });

export interface BillOnDay {
  facts: BillRowFacts;
  funded: FundedBudget;
  /** What it has set aside, below zero when it owes. */
  holds: number;
  /** Its target for this month, then for the next. */
  target: [number, number];
  unassigned: number;
}

/** A Ledger with only `bill`, as `today` shows it. */
export function billOn(
  today: CalendarDay,
  bill: BudgetLedgerSavingsGoal,
  transactions: BudgetLedgerTransaction[],
): BillOnDay {
  const month = calendarDayMonth(today);
  const [funded] = splitBudgets(
    withGoalFunding([bill], transactions, today),
  ).budgets;
  if (funded === undefined) throw new Error("The Bill has no funding");
  const facts = billRowFacts(funded, undefined, transactions, today);
  const { bills } = monthlyTargets(
    [funded],
    new Map([[bill.id, facts]]),
    month,
  );
  const posted = transactions.filter(({ date }) => date <= today);
  const paid = posted
    .filter(({ goalId }) => goalId === bill.id)
    .reduce((sum, { amount }) => sum + amount, 0);
  return {
    facts,
    funded,
    holds: Math.round((funded.fundedAmount - paid) * 100) / 100,
    target: [bills?.thisMonth.amount ?? 0, bills?.nextMonth.amount ?? 0],
    unassigned: computeLedgerGoalFunding(
      [bill],
      posted,
      undefined,
      month,
      today,
    ).unassigned,
  };
}
