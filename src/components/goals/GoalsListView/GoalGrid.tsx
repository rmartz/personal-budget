"use client";

import { GoalCard } from "@/components/goals/GoalCard";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import type { GoalEtas } from "@/lib/ledger-goal-etas";

export interface GoalGridProps {
  emptyMessage: string;
  etas: GoalEtas;
  goals: FundedGoal[];
  ledgerCashCaps: Record<string, number>;
  ledgerNames: Record<string, string>;
  /** Each open goal's rank among its ledger's open goals (`openGoalRanks`). */
  ranks: ReadonlyMap<string, number>;
}

/** A Goals tab's cards, or its message when it has none. */
export function GoalGrid({
  emptyMessage,
  etas,
  goals,
  ledgerCashCaps,
  ledgerNames,
  ranks,
}: GoalGridProps) {
  return goals.length === 0 ? (
    <p className="py-12 text-center text-muted-foreground">{emptyMessage}</p>
  ) : (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {goals.map((goal) => (
        <GoalCard
          key={goal.id}
          eta={etas.get(goal.id)}
          goal={goal}
          ledgerCashCap={ledgerCashCaps[goal.ledgerId]}
          ledgerName={ledgerNames[goal.ledgerId] ?? goal.ledgerId}
          rank={ranks.get(goal.id) ?? goal.priority}
        />
      ))}
    </div>
  );
}
