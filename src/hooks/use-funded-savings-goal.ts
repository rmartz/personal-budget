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
 * A goal moved to another ledger is missing from the new ledger's goals
 * until they load. Meanwhile the hook keeps giving the goal as it last found
 * it, with its old ledger's figures, so a page showing it stays up, with its
 * dialogs and half-typed forms, and catches up once the new ledger arrives.
 */
export function useFundedSavingsGoal(uid: string, goalId: string) {
  const found = useSavingsGoal(uid, goalId);
  const ledger = useFundedSavingsGoals(uid, found.goal?.ledgerId ?? "");
  const goal = ledger.savingsGoals.find((g) => g.id === goalId);

  // Kept from render to render: the ledger's results are memoized, so this
  // updates only when they change.
  const [last, setLast] = useState<FoundGoal>();
  if (
    goal !== undefined &&
    (last?.goal !== goal ||
      last.inflows !== ledger.inflows ||
      last.ledgerGoals !== ledger.savingsGoals)
  ) {
    setLast({
      goal,
      inflows: ledger.inflows,
      ledgerGoals: ledger.savingsGoals,
    });
  }

  const isGoalLive = found.goal !== undefined && !isGoalDeleted(found.goal);
  const shown =
    goal !== undefined
      ? { goal, inflows: ledger.inflows, ledgerGoals: ledger.savingsGoals }
      : isGoalLive && last?.goal.id === goalId
        ? last
        : undefined;

  return {
    goal: shown?.goal,
    inflows: shown?.inflows ?? ledger.inflows,
    ledgerGoals: shown?.ledgerGoals ?? ledger.savingsGoals,
    // Until the ledger's goals and transactions arrive, the goal has no
    // funding to show yet.
    isLoading:
      found.isLoading || (isGoalLive && goal === undefined) || ledger.isLoading,
    error: found.error ?? ledger.error,
  };
}
