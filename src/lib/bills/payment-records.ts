/**
 * The record of each change the user makes to one payment of a Bill (#1404),
 * kept on the Bill (`paymentChanges`). The ledger replay reads it, so a change
 * counts from the day it is made. Every write that changes, removes or takes
 * back a payment of its own goes through here.
 */
import { isWritten } from "@/lib/budgets/bill-schedule";
import { lastPaymentChange } from "@/lib/budgets/payment-changes";
import type { CalendarDay } from "@/lib/dates";
import { readOrReport } from "@/lib/firebase/read-or-report";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BillPaymentChange,
  type BillPaymentHistory,
  type BudgetLedgerSavingsGoal,
  firebaseToBudgetLedgerSavingsGoal,
  isBill,
  isGoalDeleted,
} from "@/lib/firebase/schema/savings-goals";
import type { StoredUserData } from "@/lib/user-data";
import { ledgerTransactionsIn, withPathWrites } from "@/lib/user-data-paths";

/** The Bill a payment names, as stored now; undefined when it is gone. */
function storedBillOf(
  data: StoredUserData,
  { goalId, ledgerId }: Pick<BudgetLedgerTransaction, "goalId" | "ledgerId">,
): BudgetLedgerSavingsGoal | undefined {
  const stored =
    goalId === undefined
      ? undefined
      : data.budgetLedgerSavingsGoals?.[ledgerId]?.[goalId];
  if (goalId === undefined || stored === undefined) return undefined;
  const goal = readOrReport(goalId, () =>
    firebaseToBudgetLedgerSavingsGoal(goalId, ledgerId, stored),
  );
  return goal !== undefined && isBill(goal) && !isGoalDeleted(goal)
    ? goal
    : undefined;
}

/**
 * Whether the schedule of `bill` in force has a payment due on `dueOn`. One
 * made early, then put off after a new schedule began, may have no such day.
 */
function isOnSchedule(
  bill: BudgetLedgerSavingsGoal,
  dueOn: CalendarDay,
): boolean {
  return bill.cadence !== undefined && isWritten(bill, bill.cadence, dueOn);
}

/**
 * Whether `tx` still reads as `bill` writes it: due on a day of its schedule
 * and dated then, at the Bill's amount, and, on a varying Bill, still
 * estimated.
 */
function readsAsWritten(
  tx: BudgetLedgerTransaction,
  bill: BudgetLedgerSavingsGoal,
): boolean {
  return (
    tx.date === tx.billDueOn &&
    isOnSchedule(bill, tx.date) &&
    tx.amount === bill.periodAmount &&
    (bill.bill?.isFixed === true || tx.estimated === true)
  );
}

/** Whether the payment due on `dueOn` has a last change of its own. */
export function hasOwnChange(
  { paymentChanges }: Pick<BudgetLedgerSavingsGoal, "paymentChanges">,
  dueOn: CalendarDay,
): boolean {
  const last = lastPaymentChange(paymentChanges?.[dueOn]);
  return last !== undefined && !("followsBill" in last);
}

/**
 * Whether `tx` follows its Bill: it reads as the Bill writes it, and not only
 * because the Bill came to the amount the user set. That one keeps its record,
 * and its amount when the Bill changes again. One still marked as an estimate
 * has a record of its own from the Bill's change, not the user's.
 */
export function followsItsBill(
  tx: BudgetLedgerTransaction,
  bill: BudgetLedgerSavingsGoal,
): boolean {
  return (
    readsAsWritten(tx, bill) &&
    (tx.estimated === true || !hasOwnChange(bill, tx.date))
  );
}

const changePath = (
  { id, ledgerId }: Pick<BudgetLedgerSavingsGoal, "id" | "ledgerId">,
  dueOn: CalendarDay,
  today: CalendarDay,
) =>
  `budgetLedgerSavingsGoals/${ledgerId}/${id}/paymentChanges/${dueOn}/${today}`;

/** The change that skips `tx`, with all it takes to restore it. */
export function skipOf(
  tx: BudgetLedgerTransaction,
  bill: BudgetLedgerSavingsGoal,
): BillPaymentChange {
  return {
    amount: tx.amount,
    date: tx.date,
    skipped: {
      description: tx.description,
      ...(tx.estimated === true ? { estimated: true } : {}),
      ...(followsItsBill(tx, bill) ? {} : { isEdited: true }),
      ...(tx.notes !== undefined ? { notes: tx.notes } : {}),
    },
  };
}

/** Whether an edit left what the payment costs and when alone, as a note does. */
const isSamePayment = (
  before: BudgetLedgerTransaction,
  after: BudgetLedgerTransaction,
) =>
  before.amount === after.amount &&
  before.date === after.date &&
  before.estimated === after.estimated;

/**
 * `data`, where payment `before` is already saved as edited, with the change
 * recorded as of `today`. Nothing is recorded for a payment made both before
 * and after the edit: the replay reads its own amount and day.
 */
export function withEditRecorded(
  data: StoredUserData,
  before: BudgetLedgerTransaction,
  today: CalendarDay,
): StoredUserData {
  const bill = storedBillOf(data, before);
  const after = ledgerTransactionsIn(data, before.ledgerId).transactions.find(
    ({ id }) => id === before.id,
  );
  const dueOn = after?.billDueOn;
  if (
    bill === undefined ||
    after === undefined ||
    dueOn === undefined ||
    (before.date <= today && after.date <= today)
  )
    return data;
  const change: BillPaymentChange = readsAsWritten(after, bill)
    ? { followsBill: true }
    : { amount: after.amount, date: after.date };
  if (
    "followsBill" in change &&
    (!hasOwnChange(bill, dueOn) || isSamePayment(before, after))
  )
    return data;
  return withPathWrites(data, { [changePath(bill, dueOn, today)]: change });
}

/**
 * The user's data with Bill payment `tx` skipped as of `today`: the payment is
 * removed, and its Bill keeps what it was (`SkippedPayment`). Unchanged when
 * the payment is no longer stored.
 */
export function skipPaymentIn(
  data: StoredUserData,
  { id, ledgerId }: Pick<BudgetLedgerTransaction, "id" | "ledgerId">,
  today: CalendarDay,
): StoredUserData {
  const tx = ledgerTransactionsIn(data, ledgerId).transactions.find(
    (each) => each.id === id,
  );
  if (tx === undefined) return data;
  const bill = storedBillOf(data, tx);
  return withPathWrites(data, {
    [`budgetLedgerTransactions/${ledgerId}/${id}`]: null,
    ...(bill === undefined || tx.billDueOn === undefined
      ? {}
      : { [changePath(bill, tx.billDueOn, today)]: skipOf(tx, bill) }),
  });
}

/** The writes that store `changes`, made on `today`, on `bill`. */
export function changeWrites(
  bill: Pick<BudgetLedgerSavingsGoal, "id" | "ledgerId">,
  changes: ReadonlyMap<CalendarDay, BillPaymentChange>,
  today: CalendarDay,
): Record<string, unknown> {
  return Object.fromEntries(
    [...changes].map(([dueOn, change]) => [
      changePath(bill, dueOn, today),
      change,
    ]),
  );
}

/** `bill` with `changes`, made on `today`, recorded. */
export function withChanges(
  bill: BudgetLedgerSavingsGoal,
  changes: ReadonlyMap<CalendarDay, BillPaymentChange>,
  today: CalendarDay,
): BudgetLedgerSavingsGoal {
  if (changes.size === 0) return bill;
  const paymentChanges: Record<CalendarDay, BillPaymentHistory> = {
    ...bill.paymentChanges,
  };
  for (const [dueOn, change] of changes)
    paymentChanges[dueOn] = { ...paymentChanges[dueOn], [today]: change };
  return { ...bill, paymentChanges };
}
