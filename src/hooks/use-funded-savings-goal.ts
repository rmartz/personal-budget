"use client";

import { useState } from "react";

import { useFundedSavingsGoals } from "@/hooks/use-funded-savings-goals";
import { useSavingsGoal } from "@/hooks/use-savings-goal";
import {
  isGoalDeleted,
  isGoalNotBudget,
} from "@/lib/firebase/schema/savings-goals";

type FundedLedger = ReturnType<typeof useFundedSavingsGoals>;

/** What the hook last found for its goal, with the ledger it came from. */
interface FoundGoal {
  budgetInflows: FundedLedger["budgetInflows"];
  budgets: FundedLedger["budgets"];
  earmarksFrozenThrough: FundedLedger["earmarksFrozenThrough"];
  goal: FundedLedger["savingsGoals"][number];
  history: FundedLedger["history"];
  inflows: FundedLedger["inflows"];
  ledgerGoals: FundedLedger["savingsGoals"];
  ledgerId: string;
  posted: FundedLedger["posted"];
  scheduled: FundedLedger["scheduled"];
}

/**
 * One goal with its funding, derived from its ledger's transactions and its
 * sibling goals, which it shares deposits with (`useFundedSavingsGoals`).
 * Also returns those siblings, funded, open and closed, the ledger's budgets,
 * the daily inflows to its goals and to its budgets, which project goal ETAs
 * together (`goalDepositRate`), each goal's funding history, the ledger's
 * latest move out (`earmarksFrozenThrough`), the ledger's transactions,
 * split into `posted`, dated by the browser's today, and `scheduled`, dated
 * later (#1157), and `fundedLedgerId`, the ledger all of these come from.
 * `postedThrough` is that today. A deleted goal reads as not found.
 * `isLedgerUnreadable` says a goal or transaction in the goal's current
 * ledger couldn't be read, so its funding can't be moved.
 *
 * A goal moved to another ledger is missing from the new ledger's goals,
 * or has no funding there, until that ledger's goals and transactions load.
 * Meanwhile the hook gives the goal's live record, so actions already follow
 * it to its new ledger, with everything else as it last was in its old
 * ledger: its figures, siblings, inflows and transactions, and that ledger's
 * id as `fundedLedgerId`. A page showing it stays up, with its dialogs and
 * half-typed forms, and catches up once the new ledger has loaded.
 *
 * A budget is not a goal (#759): its id reads as not found here.
 */
export function useFundedSavingsGoal(uid: string, goalId: string) {
  const found = useSavingsGoal(uid, goalId);
  const ledgerId = found.goal?.ledgerId ?? "";
  const ledger = useFundedSavingsGoals(uid, ledgerId);
  const goal = ledger.savingsGoals.find((g) => g.id === goalId);
  const current =
    goal === undefined
      ? undefined
      : {
          budgetInflows: ledger.budgetInflows,
          budgets: ledger.budgets,
          earmarksFrozenThrough: ledger.earmarksFrozenThrough,
          goal,
          history: ledger.history,
          inflows: ledger.inflows,
          ledgerGoals: ledger.savingsGoals,
          ledgerId,
          posted: ledger.posted,
          scheduled: ledger.scheduled,
        };
  const isLedgerReady = current !== undefined && !ledger.isLoading;

  // What the goal's ledger last gave once fully loaded. The ledger's results
  // are memoized, so this updates only when they change.
  const [last, setLast] = useState<FoundGoal>();
  if (
    isLedgerReady &&
    (last?.goal !== current.goal ||
      last.budgetInflows !== current.budgetInflows ||
      last.budgets !== current.budgets ||
      last.earmarksFrozenThrough !== current.earmarksFrozenThrough ||
      last.history !== current.history ||
      last.inflows !== current.inflows ||
      last.ledgerGoals !== current.ledgerGoals ||
      last.ledgerId !== current.ledgerId ||
      last.posted !== current.posted ||
      last.scheduled !== current.scheduled)
  ) {
    setLast(current);
  }

  const live =
    found.goal !== undefined &&
    !isGoalDeleted(found.goal) &&
    isGoalNotBudget(found.goal)
      ? found.goal
      : undefined;
  const shown =
    isLedgerReady || live === undefined || last?.goal.id !== goalId
      ? current
      : { ...last, goal: { ...last.goal, ...live } };

  return {
    goal: shown?.goal,
    budgetInflows: shown?.budgetInflows ?? ledger.budgetInflows,
    budgets: shown?.budgets ?? ledger.budgets,
    earmarksFrozenThrough:
      shown?.earmarksFrozenThrough ?? ledger.earmarksFrozenThrough,
    history: shown?.history ?? ledger.history,
    inflows: shown?.inflows ?? ledger.inflows,
    ledgerGoals: shown?.ledgerGoals ?? ledger.savingsGoals,
    fundedLedgerId: shown?.ledgerId ?? ledgerId,
    posted: shown?.posted ?? ledger.posted,
    postedThrough: ledger.postedThrough,
    scheduled: shown?.scheduled ?? ledger.scheduled,
    isLedgerUnreadable: ledger.hasUnreadable,
    // Until the ledger's goals and transactions arrive, the goal has no
    // funding to show yet.
    isLoading:
      found.isLoading ||
      (live !== undefined && goal === undefined) ||
      ledger.isLoading,
    error: found.error ?? ledger.error,
  };
}
