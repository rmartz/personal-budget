"use client";

import { useMemo } from "react";

import { useSavingsGoals } from "@/hooks/use-savings-goals";
import { useTransactions } from "@/hooks/use-transactions";
import { shownWithFunding } from "@/lib/funded-savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import { availableLedgerMoney } from "@/lib/ledgers/available-money";

/**
 * A ledger's goals with their funding, derived from the ledger's
 * transactions (`computeLedgerGoalFunding`), the replay's daily inflows,
 * which project goal ETAs, the money the ledger has free
 * (`availableLedgerMoney`), and the transactions themselves. Both sources
 * are kept live, so any deposit, expense or goal change re-derives every
 * goal's funding.
 * Deleted goals take part in the replay but are left out of `savingsGoals`.
 * `hasUnreadable` says a goal or transaction in the ledger couldn't be read,
 * so the funding worked out without it may be wrong. `available` is
 * undefined until both reads are complete and clean: a replay missing a
 * record could offer money that isn't there.
 */
export function useFundedSavingsGoals(uid: string, ledgerId: string) {
  const goals = useSavingsGoals(uid, ledgerId);
  const transactions = useTransactions(uid, ledgerId);
  const funding = useMemo(
    () =>
      computeLedgerGoalFunding(goals.savingsGoals, transactions.transactions),
    [goals.savingsGoals, transactions.transactions],
  );
  const savingsGoals = useMemo(
    () => shownWithFunding(goals.savingsGoals, funding),
    [goals.savingsGoals, funding],
  );

  const hasUnreadable = goals.hasUnreadable || transactions.hasUnreadable;
  const isLoading = goals.isLoading || transactions.isLoading;
  const error = goals.error ?? transactions.error;

  return {
    savingsGoals,
    inflows: funding.inflows,
    available:
      isLoading || error !== undefined || hasUnreadable
        ? undefined
        : availableLedgerMoney(funding),
    transactions: transactions.transactions,
    hasUnreadable,
    isLoading,
    error,
  };
}
