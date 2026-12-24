"use client";

import { GOAL_OVERVIEW_COPY as COPY } from "@/components/goal-purchase/copy";
import { GoalFigures } from "@/components/goals/GoalFigures";
import { InfoTooltip } from "@/components/info-tooltip";
import { Card, CardContent } from "@/components/ui/card";
import {
  type FundedGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { currencyFormatter, monthYearFormatter } from "@/lib/formatters";
import type { GoalOwnEta } from "@/lib/goal-own-eta";
import { computeGoalProgress } from "@/lib/goal-progress";

export interface GoalOverviewProps {
  /** When the goal is expected to be funded (`goalOwnEta`). */
  eta: GoalOwnEta;
  goal: FundedGoal;
  /** The ledger's cash, to flag unspent funding that exceeds it. */
  ledgerCashBalance: number;
  /** The ledger's cash cap: a target above it shows a warning. */
  ledgerCashCap?: number;
}

/**
 * The goal page's summary: the same funded and remaining figures as the
 * goal's card on the Goals list (`GoalFigures`), and, while it is open, when
 * it is expected to be funded (or why there is no date yet) and how it fills.
 */
export function GoalOverview({
  eta,
  goal,
  ledgerCashBalance,
  ledgerCashCap,
}: GoalOverviewProps) {
  const isOpen = isGoalOpen(goal);
  // An overspent ledger has no cash to spend, not a negative amount of it.
  const availableCash = Math.max(0, ledgerCashBalance);
  const isBeyondCash =
    isOpen && computeGoalProgress(goal).fundedAvailable > availableCash;

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 pt-6">
        <GoalFigures goal={goal} ledgerCashCap={ledgerCashCap} />
        {isOpen && (
          <div className="flex flex-col gap-1 text-sm text-muted-foreground">
            {eta.kind === "eta" ? (
              <p>
                <InfoTooltip label={COPY.etaSource}>
                  {COPY.eta({ month: monthYearFormatter.format(eta.date) })}
                </InfoTooltip>
              </p>
            ) : eta.kind === "no-history" ? (
              <p>
                <InfoTooltip label={COPY.noHistorySource}>
                  {COPY.noHistory}
                </InfoTooltip>
              </p>
            ) : eta.kind === "no-rate" ? (
              <p>{COPY.noRate}</p>
            ) : undefined}
            <p className="text-xs">{COPY.fillNote}</p>
            {isBeyondCash && (
              <p className="text-xs">
                <InfoTooltip
                  label={COPY.unspentBeyondCashSource({
                    cash: currencyFormatter.format(availableCash),
                  })}
                  variant="warning"
                >
                  {COPY.unspentBeyondCash}
                </InfoTooltip>
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
