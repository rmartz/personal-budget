import { GOAL_BAR_COPY } from "@/components/goals/copy";
import { currencyFormatter } from "@/lib/formatters";
import type { GoalBarParts } from "@/lib/goal-bar";

/**
 * What a goal's bar shows, read aloud: each part it has, in order. A bar
 * with only its funded part and the track reads as its percentage instead,
 * so this is undefined for it.
 */
export function goalBarValueText(parts: GoalBarParts): string | undefined {
  if (parts.owed <= 0 && parts.overTarget <= 0) return undefined;
  const format = (amount: number) => currencyFormatter.format(amount);
  return [
    GOAL_BAR_COPY.funded(format(parts.funded)),
    parts.owed > 0 && GOAL_BAR_COPY.owed(format(parts.owed)),
    parts.overTarget > 0 && GOAL_BAR_COPY.overTarget(format(parts.overTarget)),
    parts.unfunded > 0 && GOAL_BAR_COPY.unfunded(format(parts.unfunded)),
  ]
    .filter((part) => part !== false)
    .join(", ");
}
