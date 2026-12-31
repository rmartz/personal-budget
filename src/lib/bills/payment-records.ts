/**
 * The record of each change the user makes to one payment of a Bill (#1404),
 * kept on the Bill (`paymentChanges`). The ledger replay reads it, so a change
 * counts from the day it is made. Every write that changes, removes or takes
 * back a payment of its own goes through here.
 */
import { isPaymentOf } from "@/lib/bills/payment-of";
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

type PaymentChanges = NonNullable<BudgetLedgerSavingsGoal["paymentChanges"]>;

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
 * Whether `tx` still reads as `bill` wrote it: on its due day, at the Bill's
 * amount, and, on a varying Bill, still estimated.
 */
export function readsAsWritten(
  tx: BudgetLedgerTransaction,
  bill: BudgetLedgerSavingsGoal,
): boolean {
  return (
    tx.date === tx.billDueOn &&
    tx.amount === bill.periodAmount &&
    (bill.bill?.isFixed === true || tx.estimated === true)
  );
}

/** Whether the payment due on `dueOn` has a last change of its own. */
function hasOwnChange(
  { paymentChanges }: Pick<BudgetLedgerSavingsGoal, "paymentChanges">,
  dueOn: CalendarDay,
): boolean {
  const last = lastPaymentChange(paymentChanges?.[dueOn]);
  return last !== undefined && !("followsBill" in last);
}

const changePath = (
  { id, ledgerId }: Pick<BudgetLedgerSavingsGoal, "id" | "ledgerId">,
  dueOn: CalendarDay,
  today: CalendarDay,
) =>
  `budgetLedgerSavingsGoals/${ledgerId}/${id}/paymentChanges/${dueOn}/${today}`;

/** The change that skips `tx`, with all it takes to restore it. */
function skipOf(
  tx: BudgetLedgerTransaction,
  bill: BudgetLedgerSavingsGoal,
): BillPaymentChange {
  return {
    amount: tx.amount,
    date: tx.date,
    skipped: {
      description: tx.description,
      ...(tx.estimated === true ? { estimated: true } : {}),
      ...(readsAsWritten(tx, bill) ? {} : { isEdited: true }),
      ...(tx.notes !== undefined ? { notes: tx.notes } : {}),
    },
  };
}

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
  if ("followsBill" in change && !hasOwnChange(bill, dueOn)) return data;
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

/**
 * The writes that take back the changes of the payments `followers`, which an
 * edit of `bill` has just rewritten to follow it again.
 */
export function followWrites(
  bill: BudgetLedgerSavingsGoal,
  followers: readonly BudgetLedgerTransaction[],
  today: CalendarDay,
): Record<string, unknown> {
  return Object.fromEntries(
    followers.flatMap(({ billDueOn }) =>
      billDueOn !== undefined && hasOwnChange(bill, billDueOn)
        ? [[changePath(bill, billDueOn, today), { followsBill: true }]]
        : [],
    ),
  );
}

/**
 * The writes that record each payment to come that an edit of `bill` leaves as
 * it was, now that `edited` no longer says what it costs or when it is made:
 * one before the payment whose edit gave the Bill its amount, or one the user
 * changed before changes were recorded. Unrecorded, it would count at the new
 * amount.
 */
export function keptWrites(
  edited: BudgetLedgerSavingsGoal,
  kept: readonly BudgetLedgerTransaction[],
  today: CalendarDay,
): Record<string, unknown> {
  return Object.fromEntries(
    kept.flatMap((tx): [string, BillPaymentChange][] => {
      const { amount, billDueOn, date } = tx;
      if (
        billDueOn === undefined ||
        date <= today ||
        !isPaymentOf(tx, edited.id)
      )
        return [];
      const own = lastPaymentChange(edited.paymentChanges?.[billDueOn]);
      const known =
        own === undefined || "followsBill" in own
          ? { amount: edited.periodAmount, date: billDueOn }
          : own;
      return known.amount === amount && known.date === date
        ? []
        : [[changePath(edited, billDueOn, today), { amount, date }]];
    }),
  );
}

/**
 * The due days from `today` on whose payment a new schedule writes again as
 * the Bill has it, edited and skipped ones too. One already in `payments` by
 * `today` was made early, and stays as it is.
 */
function replannedDueDays(
  bill: Pick<BudgetLedgerSavingsGoal, "paymentChanges">,
  payments: readonly { date: CalendarDay; dueOn: CalendarDay }[],
  today: CalendarDay,
): CalendarDay[] {
  return Object.keys(bill.paymentChanges ?? {}).filter(
    (dueOn) =>
      dueOn >= today &&
      hasOwnChange(bill, dueOn) &&
      !payments.some(
        (payment) => payment.dueOn === dueOn && payment.date <= today,
      ),
  );
}

/** `bill`'s `paymentChanges` once it gets a new schedule on `today`. */
export function replannedChanges(
  bill: Pick<BudgetLedgerSavingsGoal, "paymentChanges">,
  payments: readonly { date: CalendarDay; dueOn: CalendarDay }[],
  today: CalendarDay,
): PaymentChanges | undefined {
  const changes = bill.paymentChanges;
  return (
    changes && {
      ...changes,
      ...Object.fromEntries(
        replannedDueDays(bill, payments, today).map(
          (dueOn): [CalendarDay, BillPaymentHistory] => [
            dueOn,
            { ...changes[dueOn], [today]: { followsBill: true } },
          ],
        ),
      ),
    }
  );
}

/**
 * The writes a new schedule makes on `today` to the changes of `bill`'s
 * payments: those due from today on follow the Bill again, and one due before,
 * moved to a later day, is gone with the schedule it was for, so it counts as
 * skipped.
 */
export function replanWrites(
  bill: BudgetLedgerSavingsGoal,
  transactions: readonly BudgetLedgerTransaction[],
  today: CalendarDay,
): Record<string, unknown> {
  const own = transactions.flatMap((tx) =>
    isPaymentOf(tx, bill.id) && tx.billDueOn !== undefined
      ? [{ date: tx.date, dueOn: tx.billDueOn, tx }]
      : [],
  );
  const changes = new Map<string, BillPaymentChange>();
  for (const dueOn of replannedDueDays(bill, own, today))
    changes.set(changePath(bill, dueOn, today), { followsBill: true });
  for (const { date, dueOn, tx } of own)
    if (date > today && dueOn < today)
      changes.set(changePath(bill, dueOn, today), skipOf(tx, bill));
  return Object.fromEntries(changes);
}
