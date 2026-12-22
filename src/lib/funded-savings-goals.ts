import type { CalendarDay } from "@/lib/calendar-day";
import { calendarDayMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  type FundedSavingsGoal,
  isGoalDeleted,
} from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import type { LedgerGoalFunding } from "@/lib/goal-ledger-funding-result";
import { postedTransactions } from "@/lib/ledgers/scheduled";

/**
 * Gives each goal its funding, derived from its own ledger's transactions
 * posted by `postedThrough` (`computeLedgerGoalFunding`): the browser's today
 * in the app, UTC−12's in the MCP tools (`serverPostedThroughDay`). A
 * scheduled transaction funds nothing until its date (#1157). Goals and
 * transactions may span ledgers. Deleted goals take part in the replay but
 * are left out of the result.
 */
export function withGoalFunding(
  goals: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
  postedThrough: CalendarDay,
): FundedSavingsGoal[] {
  const funding = { collected: {}, funded: {}, owed: {} };
  const posted = postedTransactions(transactions, postedThrough);
  for (const ledgerId of new Set(goals.map((goal) => goal.ledgerId))) {
    // Through `postedThrough`'s month, so each budget's carry-over past its
    // carryover cap goes to the goals on the 1st (#1156).
    const ledger = computeLedgerGoalFunding(
      goals.filter((goal) => goal.ledgerId === ledgerId),
      posted.filter((tx) => tx.ledgerId === ledgerId),
      undefined,
      calendarDayMonth(postedThrough),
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
