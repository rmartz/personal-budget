import { GOAL_BAR_COPY } from "@/components/goals/copy";
import type { GoalBarParts } from "@/components/goals/goal-bar";
import { currencyFormatter } from "@/lib/formatters";

/**
 * What a goal's bar shows, read aloud: each part it has, in order, with the
 * whole of what the goal still owes. Past the target the bar draws owed
 * spending in red with the rest, so the debt comes from `owedAmount`, not
 * the grey part. A bar with only its funded part and the track reads as its
 * percentage instead, so this is undefined for it.
 */
export function goalBarValueText(
  parts: GoalBarParts,
  owedAmount: number,
): string | undefined {
  if (owedAmount <= 0 && parts.overTarget <= 0) return undefined;
  const format = (amount: number) => currencyFormatter.format(amount);
  return [
    parts.funded > 0 && GOAL_BAR_COPY.funded(format(parts.funded)),
    owedAmount > 0 && GOAL_BAR_COPY.owed(format(owedAmount)),
    parts.overTarget > 0 && GOAL_BAR_COPY.overTarget(format(parts.overTarget)),
    parts.unfunded > 0 && GOAL_BAR_COPY.unfunded(format(parts.unfunded)),
  ]
    .filter((part) => part !== false)
    .join(", ");
}
