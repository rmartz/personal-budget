import {
  get,
  getDatabase,
  push,
  ref,
  remove,
  set,
  update,
} from "firebase/database";

import { paymentEditIn } from "@/lib/bills/payment-edit";
import { skipPaymentIn } from "@/lib/bills/payment-records";
import { type CalendarDay, calendarDaySchema } from "@/lib/calendar-day";
import { todayCalendarDay } from "@/lib/dates";
import { getClientApp } from "@/lib/firebase/client";
import { readOrReport } from "@/lib/firebase/read-or-report";
import {
  type BudgetLedgerTransaction,
  budgetLedgerTransactionToFirebase,
  BudgetLedgerTransactionType,
  type EnteredDepositKind,
  firebaseToBudgetLedgerTransaction,
  isInvestmentMove,
  type NewBudgetLedgerTransaction,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import {
  assertDepositKindAllowed,
  assertDepositKindEdit,
} from "@/lib/ledgers/deposit-kind";
import { assertNotStartingBalance } from "@/lib/ledgers/starting-balance";
import { orderKeyAtEndOfDay } from "@/lib/ledgers/transaction-order";
import {
  assertCanSpendFromBudget,
  getStoredBudget,
} from "@/services/budget-spending";
import { assertCanEarmark, checkEarmarkEdit } from "@/services/earmarks";
import { runUserDataTransaction } from "@/services/user-data-transaction";

function db() {
  return getDatabase(getClientApp());
}

export function transactionsRef(uid: string, ledgerId: string) {
  return ref(db(), `users/${uid}/budgetLedgerTransactions/${ledgerId}`);
}

function transactionRef(uid: string, ledgerId: string, id: string) {
  return ref(db(), `users/${uid}/budgetLedgerTransactions/${ledgerId}/${id}`);
}

export async function getTransactions(
  uid: string,
  ledgerId: string,
): Promise<BudgetLedgerTransaction[]> {
  const snapshot = await get(transactionsRef(uid, ledgerId));
  if (!snapshot.exists()) {
    return [];
  }
  return parseCollection(
    `budgetLedgerTransactions/${ledgerId}`,
    snapshot.val(),
    (id, entry) => firebaseToBudgetLedgerTransaction(id, ledgerId, entry),
  );
}

/** Saves the transaction after the rest of its day (`assertDepositKindAllowed`). */
export async function createTransaction(
  uid: string,
  ledgerId: string,
  data: NewBudgetLedgerTransaction,
): Promise<BudgetLedgerTransaction> {
  assertDepositKindAllowed(data);
  const existing = await getTransactions(uid, ledgerId);
  const newRef = push(transactionsRef(uid, ledgerId));
  if (!newRef.key) {
    throw new Error("Failed to generate transaction key");
  }
  const transaction = {
    ...data,
    createdAt: new Date(),
    order: orderKeyAtEndOfDay(existing, data.date),
  };
  await set(newRef, budgetLedgerTransactionToFirebase(transaction));
  return { id: newRef.key, ledgerId, ...transaction };
}

/** An expense as the user enters it, perhaps spent from a budget. */
export type NewExpense = Omit<
  NewBudgetLedgerTransaction,
  "goalId" | "kind" | "type"
> & {
  /** The budget it was spent from, if any. */
  budgetId?: string;
};

/**
 * Saves an expense, naming the budget it was spent from in `goalId`. Refused
 * when the budget can't take spending on its day (`assertCanSpendFromBudget`).
 */
export async function createExpense(
  uid: string,
  ledgerId: string,
  { budgetId, ...data }: NewExpense,
): Promise<BudgetLedgerTransaction> {
  if (budgetId !== undefined) {
    await assertCanSpendFromBudget(uid, ledgerId, budgetId, data.date, {
      newlyAssigned: true,
    });
  }
  return createTransaction(uid, ledgerId, {
    ...data,
    type: BudgetLedgerTransactionType.Expense,
    ...(budgetId !== undefined ? { goalId: budgetId } : {}),
  });
}

/**
 * Saves a deposit, perhaps earmarked for one goal in `goalId` (#981) or
 * one-off (`kind: "oneOff"`, #849), never both. Refused when the goal can't
 * take a new earmark on that date (`assertCanEarmark`).
 */
export async function createDeposit(
  uid: string,
  ledgerId: string,
  data: Omit<NewBudgetLedgerTransaction, "type">,
): Promise<BudgetLedgerTransaction> {
  assertDepositKindAllowed({
    ...data,
    type: BudgetLedgerTransactionType.Deposit,
  });
  if (data.goalId !== undefined) {
    await assertCanEarmark(uid, ledgerId, data.goalId, data.date);
  }
  return createTransaction(uid, ledgerId, {
    ...data,
    type: BudgetLedgerTransactionType.Deposit,
  });
}

/** The fields an edit saves. */
export type TransactionEdit = Pick<
  BudgetLedgerTransaction,
  "date" | "amount" | "description" | "notes"
> & {
  /**
   * The budget an expense was spent from: an id to assign it, `null` to take
   * it off its budget, absent to leave it as it is. Only for an expense that
   * is no goal's purchase and no transfer.
   */
  budgetId?: string | null;
  /**
   * The goal a deposit is earmarked for (#981): an id to earmark it, `null`
   * for all goals, absent to leave it as it is. Only for a deposit that is
   * no half of a goal transfer; never with `budgetId`.
   */
  earmarkGoalId?: string | null;
  /**
   * The amount is what a Bill's payment cost, so it is no estimate even when
   * the figure and a day still to come stay as they are (#1375). Absent, an
   * edit of another field leaves such a payment estimated.
   */
  isActualAmount?: true;
  /**
   * Whether a deposit is one-off (#849): `"oneOff"` to mark it, `null` to
   * clear the mark, absent to leave it as it is. Only for a plain deposit,
   * never earmarked for a goal.
   */
  kind?: EnteredDepositKind | null;
  /**
   * The amount the user was shown when the edit began. A Bill's payment left at
   * it keeps the amount stored now, which one entered on Reconcile may have
   * changed since (#1337).
   */
  shownAmount?: number;
};

/**
 * Saves the edited fields, except an amount left as `shownAmount` says. A
 * transaction moved to another day also gets an order key after the rest of
 * that day; one that keeps its day keeps its key. Throws when the
 * transaction no longer exists, rather than writing a partial record. Spending
 * from a budget must stay on or after the budget's first day
 * (`assertCanSpendFromBudget`).
 */
export async function updateTransaction(
  uid: string,
  ledgerId: string,
  id: string,
  edit: TransactionEdit,
): Promise<void> {
  const data = { ...edit };
  const date = calendarDaySchema.parse(data.date);
  const existing = await getTransactions(uid, ledgerId);
  const current = existing.find((tx) => tx.id === id);
  if (!current) {
    throw new Error(`Transaction ${id} not found`);
  }
  // The payment's amount has changed since it was shown, and not in this edit.
  const keepsNewerAmount =
    current.billDueOn !== undefined &&
    data.amount === data.shownAmount &&
    data.amount !== current.amount &&
    data.isActualAmount !== true;
  if (keepsNewerAmount) data.amount = current.amount;
  if (data.budgetId !== undefined && data.earmarkGoalId !== undefined) {
    throw new Error("An edit can't name both a budget and an earmark");
  }
  assertDepositKindEdit(current, data);
  assertNotStartingBalance(current);
  // A Bill's payment always names its Bill (#1291, design section 10).
  if (
    current.billDueOn !== undefined &&
    data.budgetId !== undefined &&
    data.budgetId !== current.goalId
  ) {
    throw new Error("A Bill's payment stays on its Bill");
  }
  if (isInvestmentMove(current)) {
    // It is edited through `updateInvestmentMove` (#1154): an edit here would
    // give it an amount (#1137).
    throw new Error("An investment move can't be edited");
  }
  await checkBudgetSpending(uid, ledgerId, current, date, data.budgetId);
  await checkEarmarkEdit(uid, ledgerId, current, data.earmarkGoalId, date);
  const fields = {
    date,
    amount: data.amount,
    description: data.description,
    ...(current.date === date
      ? {}
      : { order: orderKeyAtEndOfDay(existing, date, id) }),
    // Left alone when not given; a blank value removes the notes.
    ...(data.notes !== undefined
      ? { notes: data.notes.trim() === "" ? null : data.notes.trim() }
      : {}),
    ...(data.budgetId !== undefined ? { goalId: data.budgetId } : {}),
    ...(data.earmarkGoalId !== undefined ? { goalId: data.earmarkGoalId } : {}),
    // `null` removes the mark.
    ...(data.kind !== undefined ? { kind: data.kind } : {}),
    // A saved payment is no longer the Bill's estimate when the user typed
    // a new amount or said it is the actual one, or confirmed it at the amount
    // shown once it posted; a future payment saved at its estimate (a note,
    // say) keeps it (#1291).
    ...(current.estimated === true &&
    (data.isActualAmount === true ||
      data.amount !== current.amount ||
      (date <= todayCalendarDay() && !keepsNewerAmount))
      ? { estimated: null }
      : {}),
  };
  if (
    current.billDueOn === undefined ||
    (data.amount === current.amount &&
      date === current.date &&
      data.isActualAmount !== true)
  ) {
    await update(transactionRef(uid, ledgerId, id), fields);
    return;
  }
  // A Bill's payment whose amount changes may change its Bill too, and the
  // Bill records a payment to come given a new amount or day, in the same
  // write (`paymentEditIn`). One confirmed at its amount goes the same way: a
  // plain update would abort another payment's transaction still being saved.
  const today = todayCalendarDay();
  const result = await runUserDataTransaction(uid, (stored) =>
    paymentEditIn(stored, current, fields, today),
  );
  if (!result.committed) {
    throw new Error(`Transaction ${id} not found`);
  }
}

/**
 * Throws unless the edit keeps the expense's budget spending valid: a new
 * budget only on an expense that is no goal purchase and no transfer, and
 * any budget it names able to take spending on `date`.
 */
async function checkBudgetSpending(
  uid: string,
  ledgerId: string,
  current: BudgetLedgerTransaction,
  date: CalendarDay,
  budgetId: string | null | undefined,
): Promise<void> {
  // Neither the budget nor the day changes: nothing to check, so a goal's
  // purchase is edited without reading its goal.
  if (budgetId === undefined && date === current.date) return;
  const currentBudget =
    current.goalId === undefined
      ? undefined
      : await getStoredBudget(uid, ledgerId, current.goalId);
  if (budgetId !== undefined) {
    const assignable =
      current.type === BudgetLedgerTransactionType.Expense &&
      current.transferId === undefined &&
      (current.goalId === undefined || currentBudget !== undefined);
    if (!assignable) {
      throw new Error(`Transaction ${current.id} can't be spent from a budget`);
    }
  }
  const nextBudgetId =
    budgetId === undefined ? currentBudget?.id : (budgetId ?? undefined);
  if (nextBudgetId === undefined) return;
  const newlyAssigned = nextBudgetId !== currentBudget?.id;
  if (!newlyAssigned && date === current.date) return;
  await assertCanSpendFromBudget(uid, ledgerId, nextBudgetId, date, {
    newlyAssigned,
  });
}

/**
 * Removes the transaction; a starting balance stays: it changes only through
 * Edit ledger (#849). A Bill's payment is skipped: its Bill records it in the
 * same write (`skipPaymentIn`, #1404).
 */
export async function deleteTransaction(
  uid: string,
  ledgerId: string,
  id: string,
): Promise<void> {
  const snapshot = await get(transactionRef(uid, ledgerId, id));
  // A record that can't be read is removed without the check, so a bad
  // record can still be cleared.
  const current = snapshot.exists()
    ? readOrReport(id, () =>
        firebaseToBudgetLedgerTransaction(id, ledgerId, snapshot.val()),
      )
    : undefined;
  if (current !== undefined) assertNotStartingBalance(current);
  if (current?.billDueOn !== undefined) {
    const today = todayCalendarDay();
    const result = await runUserDataTransaction(uid, (stored) =>
      skipPaymentIn(stored, current, today),
    );
    if (!result.committed) throw new Error("Failed to skip the payment");
    return;
  }
  await remove(transactionRef(uid, ledgerId, id));
}
