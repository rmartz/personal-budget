"use client";

import { useMemo } from "react";

import { useAllSavingsGoals } from "@/hooks/use-all-savings-goals";
import { useAllTransactions } from "@/hooks/use-all-transactions";
import { usePostedThroughDay } from "@/hooks/use-posted-through-day";
import { splitBudgets } from "@/lib/firebase/schema/savings-goals";
import { withGoalFunding } from "@/lib/funded-savings-goals";

/**
 * Every ledger's goals and budgets with their funding, each derived from its
 * own ledger's transactions dated by the browser's today (`withGoalFunding`,
 * `usePostedThroughDay`, #1157), kept live, and split apart
 * (`splitBudgets`).
 */
export function useAllFundedSavingsGoals(uid: string) {
  const goals = useAllSavingsGoals(uid);
  const transactions = useAllTransactions(uid);
  const postedThrough = usePostedThroughDay();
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
