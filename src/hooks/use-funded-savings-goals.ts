"use client";

import { useMemo } from "react";

import { useSavingsGoals } from "@/hooks/use-savings-goals";
import { useTransactions } from "@/hooks/use-transactions";
import { withGoalFunding } from "@/lib/goal-ledger-funding";

/**
 * A ledger's goals with their funding, derived from the ledger's
 * transactions (`withGoalFunding`). Both are kept live, so any deposit,
 * expense or goal change re-derives every goal's funding.
 */
export function useFundedSavingsGoals(uid: string, ledgerId: string) {
  const goals = useSavingsGoals(uid, ledgerId);
  const transactions = useTransactions(uid, ledgerId);
  const savingsGoals = useMemo(
    () => withGoalFunding(goals.savingsGoals, transactions.transactions),
    [goals.savingsGoals, transactions.transactions],
  );

  return {
    savingsGoals,
    isLoading: goals.isLoading || transactions.isLoading,
    error: goals.error ?? transactions.error,
  };
}
