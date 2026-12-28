import { goalDepositRate } from "@/lib/budgets/goal-deposit-rate";
import {
  type FundedBudget,
  type FundedGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import type { GoalInflow } from "@/lib/goal-ledger-funding-result";
import { type GoalOwnEta, goalOwnEta } from "@/lib/goal-own-eta";

export interface LedgerGoalEtasInput {
  /** What the ledger's deposits offered its budgets, by day. */
  budgetInflows: readonly GoalInflow[];
  /** The ledger's budgets, closed ones too: one still owed keeps drawing. */
  budgets: readonly FundedBudget[];
  /** What the ledger's deposits offered its goals, by day. */
  inflows: readonly GoalInflow[];
  /** The ledger's goals, closed ones too: one still owed takes a share. */
  ledgerGoals: readonly FundedGoal[];
  referenceDate: Date;
}

/** Each goal's expected funding date (`GoalOwnEta`), by its id. */
export type GoalEtas = ReadonlyMap<string, GoalOwnEta>;

/**
 * Each of one ledger's open goals' own expected funding date (#1067), by
 * goal id. It takes the rate goals can count on from `goalDepositRate` and
 * each date from `goalOwnEta`, as a goal's page and its "Other Goals in This
 * Ledger" card do, so the date on a goal's row matches theirs, and a change
 * to how the rate is measured (#1066) changes all of them.
 */
export function ledgerGoalEtas({
  budgetInflows,
  budgets,
  inflows,
  ledgerGoals,
  referenceDate,
}: LedgerGoalEtasInput): Map<string, GoalOwnEta> {
  const monthlyAllocation = goalDepositRate(
    inflows,
    budgetInflows,
    budgets,
    referenceDate,
  );
  return new Map(
    ledgerGoals.filter(isGoalOpen).map((goal) => [
      goal.id,
      goalOwnEta({
        budgetInflows,
        goal,
        inflows,
        ledgerGoals,
        monthlyAllocation,
        referenceDate,
      }),
    ]),
  );
}

/**
 * How soon a goal is expected to be funded, for sorting by ETA: a funded goal
 * first, then by date, and a goal with no date (or none worked out) last.
 */
export function etaSortKey(eta: GoalOwnEta | undefined): number {
  if (eta?.kind === "funded") return -Infinity;
  return eta?.kind === "eta" ? eta.date.getTime() : Infinity;
}
