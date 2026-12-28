"use client";

import { GOAL_ETA_COPY } from "@/components/goals/copy";
import { InfoTooltip } from "@/components/info-tooltip";
import { monthYearFormatter } from "@/lib/formatters";
import type { GoalOwnEta } from "@/lib/goal-own-eta";
import { cn } from "@/lib/utils";

/** An ETA a goal still being funded can have: a funded one shows as funded. */
type UnfundedGoalEta = Exclude<GoalOwnEta, { kind: "funded" }>;

export interface GoalEtaProps {
  className?: string;
  /** The goal's own expected funding date (`goalOwnEta`). */
  eta: UnfundedGoalEta;
}

const ETA_TOOLTIP: Record<UnfundedGoalEta["kind"], string> = {
  eta: GOAL_ETA_COPY.etaSource,
  "no-history": GOAL_ETA_COPY.noHistory,
  "no-rate": GOAL_ETA_COPY.noRate,
};

/**
 * When a goal still being funded is expected to be funded (#1067): "ETA"
 * and the month, or "—" when there is no date. The tooltip sits on the term
 * and says where the date comes from, or why there is none.
 */
export function GoalEta({ className, eta }: GoalEtaProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap",
        className,
      )}
      data-goal-eta
    >
      <InfoTooltip label={ETA_TOOLTIP[eta.kind]}>
        {GOAL_ETA_COPY.term}
      </InfoTooltip>
      <span>
        {eta.kind === "eta"
          ? monthYearFormatter.format(eta.date)
          : GOAL_ETA_COPY.placeholder}
      </span>
    </span>
  );
}
