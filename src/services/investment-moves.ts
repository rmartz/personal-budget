import { push, set } from "firebase/database";

import {
  type BudgetLedgerTransaction,
  budgetLedgerTransactionToFirebase,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import {
  investedChangeFor,
  investmentMoveLimit,
  investmentMoveProblem,
  type NewInvestmentMove,
} from "@/lib/ledgers/investment-move";
import { orderKeyAtEndOfDay } from "@/lib/ledgers/transaction-order";
import { getTransactions, transactionsRef } from "@/services/transactions";

/**
 * Saves an investment move (#1137): money moved between the ledger's cash and
 * its investments, after the rest of its day. It is stored as a $0 deposit
 * with its `investedChange`, so it changes the split and never the total.
 * Refused when the amount isn't positive or is more than the source holds on
 * that day (`investmentMoveLimit`), read afresh here.
 */
export async function createInvestmentMove(
  uid: string,
  ledgerId: string,
  ledger: LedgerCashCaps,
  move: NewInvestmentMove,
): Promise<BudgetLedgerTransaction> {
  const existing = await getTransactions(uid, ledgerId);
  const limit = investmentMoveLimit(
    ledger,
    existing,
    move.date,
    move.direction,
  );
  const problem = investmentMoveProblem(move.amount, limit);
  if (problem !== undefined) {
    throw new Error(`Investment move refused: ${problem}`);
  }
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
