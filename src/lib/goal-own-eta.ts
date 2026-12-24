import { calendarDayMonth, formatLocalIsoMonth } from "@/lib/dates";
import {
  type FundedGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { computeGoalEtaFromShare, computeZipfShares } from "@/lib/goal-funding";
import type { GoalInflow } from "@/lib/goal-ledger-funding-result";
import { computeGoalProgress } from "@/lib/goal-progress";

/**
 * When a goal is expected to be funded, or why there is no date:
 * - `eta`: the month it is expected to be funded by.
 * - `funded`: it has nothing left to fund.
 * - `no-history`: its ledger has no ordinary deposits from before this month
 *   to project from.
 * - `no-rate`: its ledger's budgets take all the deposits it expects.
 */
export type GoalOwnEta =
  | { kind: "eta"; date: Date }
  | { kind: "funded" | "no-history" | "no-rate" };

export interface GoalOwnEtaInput {
  /** What the ledger's deposits offered its budgets, by day. */
  budgetInflows: readonly GoalInflow[];
  goal: FundedGoal;
  /** What the ledger's deposits offered its goals, by day. */
  inflows: readonly GoalInflow[];
  /** The ledger's goals, this one included. */
  ledgerGoals: readonly FundedGoal[];
  /** What goals can count on each month (`goalDepositRate`). */
  monthlyAllocation: number;
  referenceDate: Date;
}

/**
 * A goal's own expected funding date (#1067). It takes the goal's share of
 * the monthly amount goals can count on (`goalDepositRate`, which already
 * takes off what the budgets will draw), shared by priority with the
 * ledger's other open goals that still need funding, as the purchase page's
 * "Was" column does. A ledger whose ordinary deposits all came this month
 * has no full month to go by, so it gives no date yet: a partial month would
 * read as a whole month's rate.
 */
export function goalOwnEta({
  budgetInflows,
  goal,
  inflows,
  ledgerGoals,
  monthlyAllocation,
  referenceDate,
}: GoalOwnEtaInput): GoalOwnEta {
  if (computeGoalProgress(goal).leftToFund <= 0) return { kind: "funded" };
  const thisMonth = formatLocalIsoMonth(referenceDate);
  const hasHistory = [...inflows, ...budgetInflows].some(
    (inflow) => calendarDayMonth(inflow.date) < thisMonth,
  );
  if (!hasHistory) return { kind: "no-history" };
  const sharing = ledgerGoals.filter(
    (g) =>
      g.id === goal.id ||
      (isGoalOpen(g) && computeGoalProgress(g).leftToFund > 0),
  );
  const date = computeGoalEtaFromShare(
    goal,
    computeZipfShares(sharing).get(goal.id) ?? 0,
    monthlyAllocation,
    referenceDate,
  );
  return date === undefined ? { kind: "no-rate" } : { kind: "eta", date };
}
