import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  type FundedSavingsGoal,
  isGoalDeleted,
} from "@/lib/firebase/schema/savings-goals";
import { currentReplayMonth } from "@/lib/goal-ledger-events";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import type { LedgerGoalFunding } from "@/lib/goal-ledger-funding-result";

/**
 * A ledger's goal funding as of today (`computeLedgerGoalFunding` through
 * `currentReplayMonth`): every budget's carry-over past its carryover cap
 * has gone to the goals, even before the month's first transaction (#1156).
 */
export function computeLedgerGoalFundingToday(
  goals: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
): LedgerGoalFunding {
  return computeLedgerGoalFunding(
    goals,
    transactions,
    undefined,
    currentReplayMonth(),
  );
}

/**
 * Gives each goal its funding, derived from its own ledger's transactions
 * (`computeLedgerGoalFunding`). Goals and transactions may span ledgers.
 * Deleted goals take part in the replay but are left out of the result.
 */
export function withGoalFunding(
  goals: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
): FundedSavingsGoal[] {
  const funding = { collected: {}, funded: {}, owed: {} };
  for (const ledgerId of new Set(goals.map((goal) => goal.ledgerId))) {
    const ledger = computeLedgerGoalFundingToday(
      goals.filter((goal) => goal.ledgerId === ledgerId),
      transactions.filter((tx) => tx.ledgerId === ledgerId),
    );
    Object.assign(funding.funded, ledger.funded);
    Object.assign(funding.owed, ledger.owed);
    Object.assign(funding.collected, ledger.collected);
  }
  return shownWithFunding(goals, funding);
}

/** The per-goal figures of a replay that the app shows on each goal. */
export type GoalFundingFigures = Pick<
  LedgerGoalFunding,
  "collected" | "funded" | "owed"
>;

/**
 * The goals the app shows, each with its replayed funding and what it owes:
 * deleted goals take part in the replay but are left out here.
 */
export function shownWithFunding(
  goals: BudgetLedgerSavingsGoal[],
  { collected, funded, owed }: GoalFundingFigures,
): FundedSavingsGoal[] {
  return goals
    .filter((goal) => !isGoalDeleted(goal))
    .map((goal) => ({
      ...goal,
      fundedAmount: funded[goal.id] ?? 0,
      owedAmount: owed[goal.id] ?? 0,
      ...(collected[goal.id] !== undefined
        ? { collected: collected[goal.id] }
        : {}),
    }));
}
