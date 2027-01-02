"use client";

import { GOAL_SIBLING_PROJECTIONS_COPY } from "@/components/goal-purchase/copy";
import { InfoTooltip } from "@/components/info-tooltip";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type FundedGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { monthYearFormatter } from "@/lib/formatters";
import type { GoalInflow } from "@/lib/goal-ledger-funding-result";
import { type GoalOwnEta, goalOwnEta } from "@/lib/goal-own-eta";
import { computeGoalProgress } from "@/lib/goal-progress";

export interface GoalSiblingProjectionsProps {
  /** What the ledger's deposits offered its budgets, by day. */
  budgetInflows: readonly GoalInflow[];
  /** What the ledger's deposits offered its goals, by day. */
  inflows: readonly GoalInflow[];
  monthlyAllocation: number;
  purchasedGoal: FundedGoal;
  referenceDate: Date;
  /** The ledger's other goals, closed ones too: one still owed takes a share. */
  siblingGoals: FundedGoal[];
}

// A row's goal still needs funding and the card has history to go by, so
// the only other kind here is `no-rate`.
function renderEta(eta: GoalOwnEta) {
  return eta.kind === "eta" ? (
    monthYearFormatter.format(eta.date)
  ) : (
    <InfoTooltip label={GOAL_SIBLING_PROJECTIONS_COPY.noRate}>
      {GOAL_SIBLING_PROJECTIONS_COPY.etaPlaceholder}
    </InfoTooltip>
  );
}

/**
 * When each of the ledger's other open goals is expected to be funded, now
 * ("Expected now") and if this goal closed now ("If this Goal closes now").
 * Each date is the goal's own (`goalOwnEta`), so "Expected now" matches the
 * date on that goal's page.
 */
export function GoalSiblingProjections({
  budgetInflows,
  inflows,
  monthlyAllocation,
  purchasedGoal,
  referenceDate,
  siblingGoals,
}: GoalSiblingProjectionsProps) {
  const unfundedSiblingGoals = siblingGoals.filter(
    (g) => isGoalOpen(g) && computeGoalProgress(g).leftToFund > 0,
  );
  const etaAmong = (goal: FundedGoal, ledgerGoals: FundedGoal[]) =>
    goalOwnEta({
      budgetInflows,
      goal,
      inflows,
      ledgerGoals,
      monthlyAllocation,
      referenceDate,
    });
  const rows = unfundedSiblingGoals.map((goal) => ({
    goal,
    priorEta: etaAmong(goal, [...siblingGoals, purchasedGoal]),
    newEta: etaAmong(goal, siblingGoals),
  }));
  // Nothing to project without another open goal to fund, or without a
  // full month of deposits to project from. The parent would have to repeat
  // these checks to know, so the card decides.
  if (rows.every(({ priorEta }) => priorEta.kind === "no-history")) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold">
          {GOAL_SIBLING_PROJECTIONS_COPY.title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="px-4 py-2 font-medium">
                {GOAL_SIBLING_PROJECTIONS_COPY.columnGoal}
              </th>
              <th className="px-4 py-2 font-medium">
                {GOAL_SIBLING_PROJECTIONS_COPY.columnPriorEta}
              </th>
              <th className="px-4 py-2 font-medium">
                {GOAL_SIBLING_PROJECTIONS_COPY.columnNewEta}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ goal, newEta, priorEta }) => (
              <tr
                key={goal.id}
                className="alternating-row border-b last:border-b-0"
              >
                <td className="px-4 py-2 font-medium">{goal.name}</td>
                <td className="px-4 py-2 text-muted-foreground">
                  {renderEta(priorEta)}
                </td>
                <td className="px-4 py-2 text-muted-foreground">
                  {renderEta(newEta)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-4 py-3 text-xs text-muted-foreground">
          {GOAL_SIBLING_PROJECTIONS_COPY.footer}
        </p>
      </CardContent>
    </Card>
  );
}
