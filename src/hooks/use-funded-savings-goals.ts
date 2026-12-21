"use client";

import { useMemo } from "react";

import { useSavingsGoals } from "@/hooks/use-savings-goals";
import { useTransactions } from "@/hooks/use-transactions";
import { latestMoveOut } from "@/lib/earmarks/earmark-lock";
import { isBudget, splitBudgets } from "@/lib/firebase/schema/savings-goals";
import { shownWithFunding } from "@/lib/funded-savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";

/**
 * A ledger's goals with their funding, derived from the ledger's
 * transactions (`computeLedgerGoalFunding`), the replay's daily inflows,
 * which project goal ETAs, and the transactions themselves. Both sources are
 * kept live, so any deposit, expense or goal change re-derives every goal's
 * funding. Deleted goals take part in the replay but are left out of
 * `savingsGoals` and `budgets`. Budgets share the replay and the priority
 * order, and come apart from the goals (`splitBudgets`).
 * `earmarksFrozenThrough` is the ledger's latest move out: deposits dated
 * then or earlier keep what they are for (`latestMoveOut`, #991).
 * `hasUnreadable` says a goal or transaction in the ledger
 * couldn't be read, so the funding worked out without it may be wrong.
 */
export function useFundedSavingsGoals(uid: string, ledgerId: string) {
  const goals = useSavingsGoals(uid, ledgerId);
  const transactions = useTransactions(uid, ledgerId);
  const funding = useMemo(
    () =>
      computeLedgerGoalFunding(goals.savingsGoals, transactions.transactions),
    [goals.savingsGoals, transactions.transactions],
  );
  // Deleted budgets too: their spending still names them.
  const budgetIds = useMemo(
    () =>
      new Set(goals.savingsGoals.filter(isBudget).map((budget) => budget.id)),
    [goals.savingsGoals],
  );
  const earmarksFrozenThrough = useMemo(
    () => latestMoveOut(goals.savingsGoals),
    [goals.savingsGoals],
  );
  const shown = useMemo(
    () => splitBudgets(shownWithFunding(goals.savingsGoals, funding)),
    [goals.savingsGoals, funding],
  );

  return {
    savingsGoals: shown.goals,
    budgets: shown.budgets,
    budgetIds,
    earmarksFrozenThrough,
    inflows: funding.inflows,
    transactions: transactions.transactions,
    hasUnreadable: goals.hasUnreadable || transactions.hasUnreadable,
    isLoading: goals.isLoading || transactions.isLoading,
    error: goals.error ?? transactions.error,
  };
}
