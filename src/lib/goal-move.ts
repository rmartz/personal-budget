import type { CalendarDay } from "@/lib/calendar-day";
import { readOrReport } from "@/lib/firebase/read-or-report";
import {
  type FirebaseBudgetLedgerSavingsGoal,
  firebaseToBudgetLedgerSavingsGoal,
  isBudget,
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
  /**
   * When the move is made, as an ISO timestamp: the goal's `createdAtTime` in
   * its new ledger, so that day it shares only money recorded after it
   * arrived (#1039).
   */
  movedAtTime: string;
  /**
   * The id the goal leaves behind in its old ledger, as a deleted goal that
   * keeps that ledger's history (see `moveGoal`). A push key, so later moves
   * sort after earlier ones (`computeLedgerGoalFunding`). It also names the move:
   * both halves of the funding transfer carry it as their `transferId`
   * (`moveGoalWithFunding`), and the goal records it as the transfer in it
   * arrived with (`arrivalTransferId`).
   */
  tombstoneId: string;
  fromLedgerId: string;
  toLedgerId: string;
  name: string;
  targetAmount: number;
}

/** Why a goal can't move. */
export type GoalMoveRefusal = "has-purchases" | "is-budget" | "missing";

export type GoalMoveResult =
  | { ok: true; goals: StoredGoalsByLedger }
  | { ok: false; reason: GoalMoveRefusal };

/**
 * Whether the app can read a stored goal. Goals it can't read are left as
 * stored, as every rewrite of a ledger's goals does, and reported.
 */
function isReadable(goalId: string, entry: unknown): boolean {
  return (
    readOrReport(goalId, () =>
      firebaseToBudgetLedgerSavingsGoal(goalId, "", entry),
    ) !== undefined
  );
}

/** A stored goal without what only meant something in its old ledger. */
function withoutLedgerHistory(
  goal: FirebaseBudgetLedgerSavingsGoal,
): FirebaseBudgetLedgerSavingsGoal {
  const rest = { ...goal };
  delete rest.closedPeriods;
  delete rest.priorSettings;
  // Its opening was set against the old ledger, and travels with its
  // funding: it never takes the new ledger's. One that went past the old
  // ledger's free money leaves it below zero, for its own deposits to refill.
  delete rest.openingAmount;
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
 * The priority that puts a new open goal after a ledger's open goals, as
 * stored: one past the largest open priority number, even if earlier deletes
 * left gaps, so it never shares a priority with one of them.
 */
export function nextOpenPriority(
  goals: Record<string, FirebaseBudgetLedgerSavingsGoal>,
): number {
  return Math.max(0, ...openGoals(goals).map(([, g]) => g.priority)) + 1;
}

/**
 * The priority that puts a new open record ahead of a ledger's open records,
 * as stored: one below the smallest open priority number, so it shares none
 * and no other record's priority (or its settings history) changes. A new
 * Bill takes it (#1291, design section 6); with none open it is 1.
 */
export function firstOpenPriority(
  goals: Record<string, FirebaseBudgetLedgerSavingsGoal>,
): number {
  return Math.min(2, ...openGoals(goals).map(([, g]) => g.priority)) - 1;
}

/**
 * Moves a goal to another ledger, with its new name and target. An open goal
 * goes after the new ledger's open goals, and the open goals it leaves behind
 * close up their priorities. A closed goal stays closed and keeps its
 * priority, which no longer counts. A goal with purchases stays put: their
 * expenses are in its ledger. Goals the app can't read are left as stored.
 *
 * Its funding is derived from its ledger. The old ledger keeps the goal's
 * history as a deleted goal under `tombstoneId`, closed on `movedAt`, so the
 * funding it held there before the move stays as it was; the goal itself
 * starts in the new ledger on `movedAt` with no closed periods or settings
 * history. Carrying its funding across is the caller's: a transfer out of
 * the old ledger and in to the new one. The goals left behind take their new
 * priorities from `movedAt` on.
 */
export function moveGoal(
  goals: StoredGoalsByLedger,
  move: GoalMove,
): GoalMoveResult {
  const fromGoals = goals[move.fromLedgerId] ?? {};
  const goal = fromGoals[move.goalId];
  // A deleted goal is kept only for its ledger's history: it has gone.
  if (
    goal === undefined ||
    !isReadable(move.goalId, goal) ||
    goal.deletedAt !== undefined
  ) {
    return { ok: false, reason: "missing" };
  }
  if (Object.keys(goal.purchases ?? {}).length > 0) {
    return { ok: false, reason: "has-purchases" };
  }
  // A budget's spending is only in its ledger's expenses, which the funding
  // carried across here doesn't account for, so budgets don't move (#759).
  if (isBudget(goal)) return { ok: false, reason: "is-budget" };

  const isOpen = isGoalOpen(goal);
  const staying = Object.entries(fromGoals).filter(
    ([id]) => id !== move.goalId,
  );
  const stayingOpen = openGoals(Object.fromEntries(staying));
  // Closing up the gap keeps goals that share a priority sharing one, so the
  // move day's split is the one it had before the move.
  const priorities = [...new Set(stayingOpen.map(([, g]) => g.priority))].sort(
    (a, b) => a - b,
  );
  const renumbered = stayingOpen.map(([id, g]) => {
    const priority = priorities.indexOf(g.priority) + 1;
    return [
      id,
      withSettingsRecorded(g, { ...g, priority }, move.movedAt),
    ] as const;
  });
  const toGoals = goals[move.toLedgerId] ?? {};

  return {
    ok: true,
    goals: {
      ...goals,
      [move.fromLedgerId]: {
        ...Object.fromEntries(staying),
        ...Object.fromEntries(renumbered),
        [move.tombstoneId]: {
          ...goal,
          closedAt: goal.closedAt ?? move.movedAt,
          deletedAt: move.movedAt,
          movedGoalId: move.goalId,
        },
      },
      [move.toLedgerId]: {
        ...toGoals,
        [move.goalId]: {
          ...withoutLedgerHistory(goal),
          // Set even when no funding moves, so the goal claims no transfer.
          arrivalTransferId: move.tombstoneId,
          createdAt: move.movedAt,
          createdAtTime: move.movedAtTime,
          name: move.name,
          targetAmount: move.targetAmount,
          priority: isOpen ? nextOpenPriority(toGoals) : goal.priority,
        },
      },
    },
  };
}
