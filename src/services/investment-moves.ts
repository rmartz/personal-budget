import { push, set } from "firebase/database";

import { isCalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  budgetLedgerTransactionToFirebase,
  BudgetLedgerTransactionType,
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
  if (!isValidInvestmentMoveAmount(move.amount)) {
    throw new Error("Investment move refused: notPositive");
  }
  if (!isCalendarDay(move.date)) {
    throw new Error("Investment move refused: noDate");
  }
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
