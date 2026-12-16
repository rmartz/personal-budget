import type { CalendarDay } from "@/lib/calendar-day";
import {
  type FirebaseBudgetLedgerSavingsGoal,
  firebaseToBudgetLedgerSavingsGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { withSettingsRecorded } from "@/lib/goal-settings";

/** Every ledger's goals, as stored: ledger id → goal id → goal. */
export type StoredGoalsByLedger = Record<
  string,
  Record<string, FirebaseBudgetLedgerSavingsGoal> | undefined
>;

export interface GoalMove {
  goalId: string;
  /** The calendar day of the move: the goal is funded in its new ledger from then on. */
  movedAt: CalendarDay;
  fromLedgerId: string;
  toLedgerId: string;
  name: string;
  targetAmount: number;
}

export type GoalMoveResult =
  | { ok: true; goals: StoredGoalsByLedger }
  | { ok: false; reason: "has-purchases" | "missing" };

/**
 * Whether the app can read a stored goal. Goals it can't read are left as
 * stored, as every rewrite of a ledger's goals does.
 */
function isReadable(goalId: string, entry: unknown): boolean {
  try {
    firebaseToBudgetLedgerSavingsGoal(goalId, "", entry);
    return true;
  } catch {
    return false;
  }
}

/** A stored goal without what only meant something in its old ledger. */
function withoutLedgerHistory(
  goal: FirebaseBudgetLedgerSavingsGoal,
): FirebaseBudgetLedgerSavingsGoal {
  const rest = { ...goal };
  delete rest.closedPeriods;
  delete rest.priorSettings;
  return rest;
}

/** A ledger's readable open goals, as stored. */
function openGoals(
  goals: Record<string, FirebaseBudgetLedgerSavingsGoal>,
): [string, FirebaseBudgetLedgerSavingsGoal][] {
  return Object.entries(goals).filter(
    ([id, g]) => isReadable(id, g) && isGoalOpen(g),
  );
}

/**
 * Moves a goal to another ledger, with its new name and target. An open goal
 * goes after the new ledger's open goals, and the open goals it leaves behind
 * close up their priorities. A closed goal stays closed and keeps its
 * priority, which no longer counts. A goal with purchases stays put: their
 * expenses are in its ledger. Goals the app can't read are left as stored.
 *
 * Its funding is derived from its ledger, so the goal leaves its funding
 * behind and starts again in the new ledger on `movedAt`, as a new goal
 * would. Its earlier closed periods and settings belong to the old ledger and
 * are dropped. The goals left behind take their new priorities from
 * `movedAt` on.
 */
export function moveGoal(
  goals: StoredGoalsByLedger,
  move: GoalMove,
): GoalMoveResult {
  const fromGoals = goals[move.fromLedgerId] ?? {};
  const goal = fromGoals[move.goalId];
  if (goal === undefined || !isReadable(move.goalId, goal)) {
    return { ok: false, reason: "missing" };
  }
  if (Object.keys(goal.purchases ?? {}).length > 0) {
    return { ok: false, reason: "has-purchases" };
  }

  const isOpen = isGoalOpen(goal);
  const staying = Object.entries(fromGoals).filter(
    ([id]) => id !== move.goalId,
  );
  const renumbered = openGoals(Object.fromEntries(staying))
    .sort(([, a], [, b]) => a.priority - b.priority)
    .map(
      ([id, g], index) =>
        [
          id,
          withSettingsRecorded(g, { ...g, priority: index + 1 }, move.movedAt),
        ] as const,
    );
  const toGoals = goals[move.toLedgerId] ?? {};
  // After the lowest open priority, even if earlier deletes left gaps.
  const lastPriority = Math.max(
    0,
    ...openGoals(toGoals).map(([, g]) => g.priority),
  );

  return {
    ok: true,
    goals: {
      ...goals,
      [move.fromLedgerId]: {
        ...Object.fromEntries(staying),
        ...Object.fromEntries(renumbered),
      },
      [move.toLedgerId]: {
        ...toGoals,
        [move.goalId]: {
          ...withoutLedgerHistory(goal),
          createdAt: move.movedAt,
          name: move.name,
          targetAmount: move.targetAmount,
          priority: isOpen ? lastPriority + 1 : goal.priority,
        },
      },
    },
  };
}
