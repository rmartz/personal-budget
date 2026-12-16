"use client";

import { TriangleAlert } from "lucide-react";

import { GOAL_CASH_CAP_WARNING_COPY } from "@/components/goals/copy";
import { InfoTooltip } from "@/components/info-tooltip";
import { currencyFormatter } from "@/lib/formatters";

export interface GoalCashCapWarningProps {
  /** The ledger's cash cap, which the goal's target is above. */
  cashCap: number;
}

/**
 * Warns that a goal's target is above its ledger's cash cap. Show it next to
 * the target when `isTargetAboveCashCap` holds.
 */
export function GoalCashCapWarning({ cashCap }: GoalCashCapWarningProps) {
  return (
    <InfoTooltip
      className="text-amber-600 dark:text-amber-400"
      label={GOAL_CASH_CAP_WARNING_COPY.label(
        currencyFormatter.format(cashCap),
      )}
    >
      <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" />
    </InfoTooltip>
  );
}
