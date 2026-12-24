"use client";

import {
  GOAL_CARD_COPY,
  GOAL_OVERSPENT_BAR_COPY,
  GOAL_OWED_COPY,
} from "@/components/goals/copy";
import { goalBarParts, goalBarSegments } from "@/components/goals/goal-bar";
import { goalBarValueText } from "@/components/goals/goal-bar-value-text";
import { GoalCashCapWarning } from "@/components/goals/GoalCashCapWarning";
import { InfoTooltip } from "@/components/info-tooltip";
import { Bar } from "@/components/ui/bar";
import { currencyFormatter } from "@/lib/formatters";
import { type GoalProgress, isTargetAboveCashCap } from "@/lib/goal-progress";
import { cn } from "@/lib/utils";

export interface GoalProgressBarProps {
  /** The ledger's cash cap: a target above it shows a warning. */
  cashCap?: number;
  /** The goal's figures, from `computeGoalProgress`. */
  progress: GoalProgress;
  targetAmount: number;
}

const WARNING_TEXT = "font-medium text-amber-700 dark:text-amber-400";

export function GoalProgressBar({
  cashCap,
  progress,
  targetAmount,
}: GoalProgressBarProps) {
  const {
    coveredAmount,
    fundedAvailable,
    fundedPercent,
    isFullySpent,
    leftToFund,
    overTargetAmount,
    owedAmount,
    spentAmount,
    standing,
  } = progress;
  const isOwed = owedAmount > 0;
  const isPastTarget = overTargetAmount > 0;
  const segments = goalBarSegments(progress, targetAmount);
  const overTarget = currencyFormatter.format(overTargetAmount);
  const parts = goalBarParts(progress, targetAmount);
  const valueText = goalBarValueText(parts, overTargetAmount);
  const spentAhead = currencyFormatter.format(owedAmount);

  return (
    <div className="flex flex-col gap-2">
      {/* What the goal has left to spend leads: its total funding includes
          what it already spent, so it would read as more to spend (#1246). */}
      <div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl font-bold tabular-nums">
            {currencyFormatter.format(fundedAvailable)}
          </span>
          <span className="text-sm text-muted-foreground">
            {GOAL_CARD_COPY.available}
          </span>
          {isTargetAboveCashCap(targetAmount, cashCap) && (
            <GoalCashCapWarning cashCap={cashCap} />
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {GOAL_CARD_COPY.fundedOfTarget({
            funded: currencyFormatter.format(coveredAmount),
            target: currencyFormatter.format(targetAmount),
          })}
        </p>
      </div>

      <Bar
        value={segments.funded}
        spent={segments.spent}
        owed={segments.owed}
        overspent={segments.owedPastTarget}
        aria-valuetext={valueText}
        className="w-full"
      />

      {/* The key sits right under the bar it explains, and the figures to
          its right; when the row wraps, the key stays first and the figures
          drop below it. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {/* The key to the bar's two shades once it has both, in the bar's
            order: the funding already spent, then what is available. Spent
            ahead of funding, the pale part is only some of the spending, and
            the hint beside the bar explains its colours instead. */}
        {segments.spent > 0 && !isOwed && (
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-sm bg-primary/40"
              />
              {GOAL_CARD_COPY.spentLabel({
                spent: currencyFormatter.format(spentAmount),
              })}
            </li>
            {fundedAvailable > 0 && (
              <li className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-sm bg-primary"
                />
                {GOAL_CARD_COPY.availableLabel({
                  available: currencyFormatter.format(fundedAvailable),
                })}
              </li>
            )}
          </ul>
        )}

        <div className="ml-auto flex flex-wrap items-center justify-end gap-x-2 gap-y-1 text-sm">
          {isPastTarget && isOwed ? (
            // The overspent hint describes a funded target, which this goal
            // hasn't reached: its hint, beside it, explains the bar.
            <span className={cn(WARNING_TEXT, "whitespace-nowrap")}>
              {GOAL_CARD_COPY.overTargetLabel(overTarget)}
            </span>
          ) : isPastTarget ? (
            <InfoTooltip
              label={GOAL_OVERSPENT_BAR_COPY.hint}
              variant="warning"
              className={cn(WARNING_TEXT, "whitespace-nowrap")}
            >
              <span>{GOAL_CARD_COPY.overTargetLabel(overTarget)}</span>
            </InfoTooltip>
          ) : (
            <span className="whitespace-nowrap text-muted-foreground">
              {GOAL_CARD_COPY.fundedLabel(fundedPercent)}
            </span>
          )}
          <span aria-hidden="true" className="text-muted-foreground">
            ·
          </span>
          {isOwed ? (
            <InfoTooltip
              label={GOAL_OWED_COPY.hint}
              className="text-right text-muted-foreground"
            >
              <span>
                {parts.unfunded > 0
                  ? GOAL_CARD_COPY.spentAheadToTargetLabel({
                      ahead: spentAhead,
                      toTarget: currencyFormatter.format(parts.unfunded),
                    })
                  : GOAL_CARD_COPY.spentAheadLabel(spentAhead)}
              </span>
            </InfoTooltip>
          ) : (
            // Not spent ahead, so funding covers what was spent: purchases at
            // or past the target reached it, overspent or not.
            <span
              className={cn(
                "text-right",
                isFullySpent || standing === "funded"
                  ? "font-medium text-green-600 dark:text-green-400"
                  : "text-muted-foreground",
              )}
            >
              {isFullySpent
                ? GOAL_CARD_COPY.fullySpent
                : standing === "funded"
                  ? GOAL_CARD_COPY.fullyFunded
                  : GOAL_CARD_COPY.toTargetLabel({
                      amount: currencyFormatter.format(leftToFund),
                    })}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
