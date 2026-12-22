"use client";

import { useMemo } from "react";

import { useSavingsGoals } from "@/hooks/use-savings-goals";
import { useTransactions } from "@/hooks/use-transactions";
import { latestMoveOut } from "@/lib/earmarks/earmark-lock";
import { isBudget, splitBudgets } from "@/lib/firebase/schema/savings-goals";
import {
  computeLedgerGoalFundingToday,
  shownWithFunding,
} from "@/lib/funded-savings-goals";
import { availableLedgerMoney } from "@/lib/ledgers/available-money";

/**
 * A ledger's goals with their funding, derived from the ledger's
 * transactions (`computeLedgerGoalFundingToday`), the replay's daily inflows to
 * the goals and to the budgets, which project goal ETAs together
 * (`goalDepositRate`), the money the ledger has free
 * (`availableLedgerMoney`), and the transactions themselves. Both sources
 * are kept live, so any deposit, expense or goal change re-derives every
 * goal's funding. Deleted goals take part in the replay but are left out of
 * `savingsGoals` and `budgets`. Budgets share the replay and the priority
 * order, and come apart from the goals (`splitBudgets`).
 * `earmarksFrozenThrough` is the ledger's latest move out: deposits dated
 * then or earlier keep what they are for (`latestMoveOut`, #991).
 * `hasUnreadable` says a goal or transaction in the ledger couldn't be read,
 * so the funding worked out without it may be wrong. `available` is
 * undefined until both reads are complete and clean: a replay missing a
 * record could offer money that isn't there. `records` are the goals and
 * budgets as stored, deleted ones included, for a replay of their own
 * (`budgetOpeningFreeMoney`).
 */
export function useFundedSavingsGoals(uid: string, ledgerId: string) {
  const goals = useSavingsGoals(uid, ledgerId);
  const transactions = useTransactions(uid, ledgerId);
  const funding = useMemo(
    () =>
      computeLedgerGoalFundingToday(
        goals.savingsGoals,
        transactions.transactions,
      ),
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

  const hasUnreadable = goals.hasUnreadable || transactions.hasUnreadable;
  const isLoading = goals.isLoading || transactions.isLoading;
  const error = goals.error ?? transactions.error;

  return {
    savingsGoals: shown.goals,
    budgets: shown.budgets,
    budgetIds,
    earmarksFrozenThrough,
    inflows: funding.inflows,
    budgetInflows: funding.budgetInflows,
    available:
      isLoading || error !== undefined || hasUnreadable
        ? undefined
        : availableLedgerMoney(funding),
    transactions: transactions.transactions,
    records: goals.savingsGoals,
    hasUnreadable,
    isLoading,
    error,
  };
}
