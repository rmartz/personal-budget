"use client";

import { useMemo } from "react";

import { useAllSavingsGoals } from "@/hooks/use-all-savings-goals";
import { useAllTransactions } from "@/hooks/use-all-transactions";
import { postedThroughDay } from "@/lib/dates";
import { splitBudgets } from "@/lib/firebase/schema/savings-goals";
import { withGoalFunding } from "@/lib/funded-savings-goals";

/**
 * Every ledger's goals and budgets with their funding, each derived from its
 * own ledger's transactions posted by today (`withGoalFunding`,
 * `postedThroughDay`), kept live, and split apart (`splitBudgets`).
 */
export function useAllFundedSavingsGoals(uid: string) {
  const goals = useAllSavingsGoals(uid);
  const transactions = useAllTransactions(uid);
  const postedThrough = postedThroughDay();
  const funded = useMemo(
    () =>
      splitBudgets(
        withGoalFunding(goals.goals, transactions.transactions, postedThrough),
      ),
    [goals.goals, transactions.transactions, postedThrough],
  );

  return {
    goals: funded.goals,
    budgets: funded.budgets,
    isLoading: goals.isLoading || transactions.isLoading,
    error: goals.error ?? transactions.error,
  };
}
