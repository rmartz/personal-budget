import { child, push, set, update } from "firebase/database";

import { isCalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  budgetLedgerTransactionToFirebase,
  BudgetLedgerTransactionType,
  isInvestmentMove,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  investedChangeFor,
  isValidInvestmentMoveAmount,
  type NewInvestmentMove,
} from "@/lib/ledgers/investment-move";
import { orderKeyAtEndOfDay } from "@/lib/ledgers/transaction-order";
import { getTransactions, transactionsRef } from "@/services/transactions";

/**
 * Saves an investment move (#1137): money moved between the ledger's cash and
 * its investments, after the rest of its day. It is stored as a $0 deposit
 * with its `investedChange`, so it changes the split and never the total.
 * Refused only when the amount isn't positive or the date isn't a day. More
 * than is available is saved as asked: the dialog has already warned that it
 * takes a balance below zero.
 */
export async function createInvestmentMove(
  uid: string,
  ledgerId: string,
  move: NewInvestmentMove,
): Promise<BudgetLedgerTransaction> {
  assertValidMove(move);
  const existing = await getTransactions(uid, ledgerId);
  const newRef = push(transactionsRef(uid, ledgerId));
  if (!newRef.key) {
    throw new Error("Failed to generate transaction key");
  }
  const transaction = {
    amount: 0,
    createdAt: new Date(),
    date: move.date,
    description: move.description,
    investedChange: investedChangeFor(move),
    kind: "investmentMove" as const,
    order: orderKeyAtEndOfDay(existing, move.date),
    type: BudgetLedgerTransactionType.Deposit,
  };
  await set(newRef, budgetLedgerTransactionToFirebase(transaction));
  return { id: newRef.key, ledgerId, ...transaction };
}

/**
 * Saves an edit to an investment move (#1154): its amount, direction, date
 * and description. Refused, as a new move is, only when the amount isn't
 * positive or the date isn't a day, and when the transaction is no move. A
 * move that keeps its day keeps its place in it; one moved to another day
 * settles after the rest of that day.
 */
export async function updateInvestmentMove(
  uid: string,
  ledgerId: string,
  id: string,
  move: NewInvestmentMove,
): Promise<void> {
  assertValidMove(move);
  const existing = await getTransactions(uid, ledgerId);
  const current = existing.find((tx) => tx.id === id);
  if (current === undefined || !isInvestmentMove(current)) {
    throw new Error(`Investment move ${id} not found`);
  }
  await update(child(transactionsRef(uid, ledgerId), id), {
    date: move.date,
    description: move.description,
    investedChange: investedChangeFor(move),
    ...(current.date === move.date
      ? {}
      : { order: orderKeyAtEndOfDay(existing, move.date, id) }),
  });
}

function assertValidMove(move: NewInvestmentMove): void {
  if (!isValidInvestmentMoveAmount(move.amount)) {
    throw new Error("Investment move refused: notPositive");
  }
  if (!isCalendarDay(move.date)) {
    throw new Error("Investment move refused: noDate");
  }
}
