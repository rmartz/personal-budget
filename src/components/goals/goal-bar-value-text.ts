import { GOAL_BAR_COPY } from "@/components/goals/copy";
import type { GoalBarParts } from "@/components/goals/goal-bar";
import { currencyFormatter } from "@/lib/formatters";

/**
 * What a goal's bar shows, read aloud: each part it has, in order, then how
 * far it is over its target, if it is. A funded part with spending reads as
 * what was spent and what is left. A bar with only an unspent funded part and
 * the track reads as its percentage instead, so this is undefined for it.
 */
export function goalBarValueText(
  parts: GoalBarParts,
  overTargetAmount: number,
): string | undefined {
  if (
    parts.owed + parts.owedPastTarget + parts.spent <= 0 &&
    overTargetAmount <= 0
  ) {
    return undefined;
  }
  const format = (amount: number) => currencyFormatter.format(amount);
  const unspent = parts.funded - parts.spent;
  return [
    parts.spent > 0 && GOAL_BAR_COPY.spent({ amount: format(parts.spent) }),
    parts.spent > 0
      ? unspent > 0 && GOAL_BAR_COPY.unspent({ amount: format(unspent) })
      : parts.funded > 0 && GOAL_BAR_COPY.funded(format(parts.funded)),
    parts.owed > 0 && GOAL_BAR_COPY.owed(format(parts.owed)),
    parts.owedPastTarget > 0 &&
      GOAL_BAR_COPY.owedPastTarget(format(parts.owedPastTarget)),
    parts.unfunded > 0 && GOAL_BAR_COPY.unfunded(format(parts.unfunded)),
    overTargetAmount > 0 && GOAL_BAR_COPY.overTarget(format(overTargetAmount)),
  ]
    .filter((part) => part !== false)
    .join(", ");
}
