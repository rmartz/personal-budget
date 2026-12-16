"use client";

import { useState } from "react";

import { useFundedSavingsGoals } from "@/hooks/use-funded-savings-goals";
import { useSavingsGoal } from "@/hooks/use-savings-goal";
import { isGoalDeleted } from "@/lib/firebase/schema/savings-goals";

type FundedLedger = ReturnType<typeof useFundedSavingsGoals>;

/** What the hook last found for its goal, with the ledger it came from. */
interface FoundGoal {
  goal: FundedLedger["savingsGoals"][number];
  inflows: FundedLedger["inflows"];
  ledgerGoals: FundedLedger["savingsGoals"];
}

/**
 * One goal with its funding, derived from its ledger's transactions and its
 * sibling goals, which it shares deposits with (`useFundedSavingsGoals`).
 * Also returns those siblings, funded, open and closed, and the ledger's
 * daily inflows to its goals, which project goal ETAs. A deleted goal reads
 * as not found.
 *
 * A goal moved to another ledger is missing from the new ledger's goals,
 * or has no funding there, until that ledger's goals and transactions load.
 * Meanwhile the hook gives the goal's live record, so actions already follow
 * it to its new ledger, with the figures it last had in its old ledger. A
 * page showing it stays up, with its dialogs and half-typed forms, and
 * catches up once the new ledger has loaded.
 */
export function useFundedSavingsGoal(uid: string, goalId: string) {
  const found = useSavingsGoal(uid, goalId);
  const ledger = useFundedSavingsGoals(uid, found.goal?.ledgerId ?? "");
  const goal = ledger.savingsGoals.find((g) => g.id === goalId);
  const current =
    goal === undefined
      ? undefined
      : { goal, inflows: ledger.inflows, ledgerGoals: ledger.savingsGoals };
  const isLedgerReady = current !== undefined && !ledger.isLoading;

  // The figures from the last time the goal's ledger had fully loaded. The
  // ledger's results are memoized, so this updates only when they change.
  const [last, setLast] = useState<FoundGoal>();
  if (
    isLedgerReady &&
    (last?.goal !== current.goal ||
      last.inflows !== current.inflows ||
      last.ledgerGoals !== current.ledgerGoals)
  ) {
    setLast(current);
  }

  const live =
    found.goal !== undefined && !isGoalDeleted(found.goal)
      ? found.goal
      : undefined;
  const shown =
    isLedgerReady || live === undefined || last?.goal.id !== goalId
      ? current
      : { ...last, goal: { ...last.goal, ...live } };

  return {
    goal: shown?.goal,
    inflows: shown?.inflows ?? ledger.inflows,
    ledgerGoals: shown?.ledgerGoals ?? ledger.savingsGoals,
    // Until the ledger's goals and transactions arrive, the goal has no
    // funding to show yet.
    isLoading:
      found.isLoading ||
      (live !== undefined && goal === undefined) ||
      ledger.isLoading,
    error: found.error ?? ledger.error,
  };
}
