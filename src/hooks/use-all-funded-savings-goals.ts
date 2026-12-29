"use client";

import { useMemo, useState } from "react";

import { useAllSavingsGoals } from "@/hooks/use-all-savings-goals";
import { useAllTransactions } from "@/hooks/use-all-transactions";
import { usePostedThroughDay } from "@/hooks/use-posted-through-day";
import { splitBudgets } from "@/lib/firebase/schema/savings-goals";
import {
  ledgersGoalFunding,
  mergedFundingFigures,
  shownWithFunding,
} from "@/lib/funded-savings-goals";
import { type GoalEtas, ledgerGoalEtas } from "@/lib/ledger-goal-etas";

/**
 * Every ledger's goals and budgets with their funding, each derived from its
 * own ledger's transactions dated by the browser's today
 * (`ledgersGoalFunding`, as `withGoalFunding` runs it, `usePostedThroughDay`,
 * #1157), kept live, and split apart (`splitBudgets`). `goalEtas` holds each
 * open goal's expected funding date, worked out within its own ledger as its
 * page does (`ledgerGoalEtas`, #1067).
 */
export function useAllFundedSavingsGoals(uid: string) {
  const goals = useAllSavingsGoals(uid);
  const transactions = useAllTransactions(uid);
  const postedThrough = usePostedThroughDay();
  // The moment the ETAs stand for, as a goal's page takes it on load.
  const [referenceDate] = useState(() => new Date());
  const funded = useMemo(() => {
    const ledgers = ledgersGoalFunding(
      goals.goals,
      transactions.transactions,
      postedThrough,
    );
    const shown = splitBudgets(
      shownWithFunding(goals.goals, mergedFundingFigures(ledgers.values())),
    );
    const goalEtas: GoalEtas = new Map(
      [...ledgers].flatMap(([ledgerId, ledger]) => [
        ...ledgerGoalEtas({
          budgetInflows: ledger.budgetInflows,
          budgets: shown.budgets.filter((b) => b.ledgerId === ledgerId),
          inflows: ledger.inflows,
          ledgerGoals: shown.goals.filter((g) => g.ledgerId === ledgerId),
          referenceDate,
        }),
      ]),
    );
    return { ...shown, goalEtas };
  }, [goals.goals, transactions.transactions, postedThrough, referenceDate]);

  return {
    goals: funded.goals,
    budgets: funded.budgets,
    goalEtas: funded.goalEtas,
    isLoading: goals.isLoading || transactions.isLoading,
    error: goals.error ?? transactions.error,
  };
}
