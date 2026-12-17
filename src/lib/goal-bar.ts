import type { GoalProgress } from "@/lib/goal-progress";

/**
 * A goal's progress bar in amounts. The bar spans the larger of the target
 * and what was spent; its parts, in order, are:
 */
export interface GoalBarParts {
  /** Funded, up to the target. */
  funded: number;
  /** Spent ahead of its funding, up to the target: still to repay. */
  owed: number;
  /** Spent past the target. */
  overTarget: number;
  /** Below the target, neither funded nor spent: the empty track. */
  unfunded: number;
}

/** The coloured parts of a goal's bar, as percentages of its length. */
export type GoalBarSegments = Omit<GoalBarParts, "unfunded">;

/**
 * Splits a goal's bar into its parts. What the goal covers (`coveredAmount`)
 * is funded up to the target. What it spent beyond that is owed up to the
 * target, and anything spent past the target is over it, repaid or not. At
 * most three parts show at once: below the target the track takes what
 * neither funding nor spending reached, and past it there is no track.
 */
export function goalBarParts(
  progress: Pick<GoalProgress, "coveredAmount" | "spentAmount">,
  targetAmount: number,
): GoalBarParts {
  const { coveredAmount, spentAmount } = progress;
  const funded = Math.min(coveredAmount, targetAmount);
  const owed = Math.max(0, Math.min(spentAmount, targetAmount) - funded);
  return {
    funded,
    owed,
    overTarget: Math.max(0, spentAmount - targetAmount),
    unfunded: Math.max(0, targetAmount - funded - owed),
  };
}

/**
 * A goal's bar as percentages of its length (`goalBarParts`). Within its
 * target the funded part is the funded percent, held below 100 until the
 * goal is funded.
 */
export function goalBarSegments(
  progress: Pick<
    GoalProgress,
    "coveredAmount" | "fundedPercent" | "spentAmount"
  >,
  targetAmount: number,
): GoalBarSegments {
  const span = Math.max(targetAmount, progress.spentAmount);
  if (span <= 0) return { funded: 0, owed: 0, overTarget: 0 };
  const parts = goalBarParts(progress, targetAmount);
  const percent = (amount: number) => (amount / span) * 100;
  return {
    funded:
      progress.spentAmount <= targetAmount
        ? progress.fundedPercent
        : percent(parts.funded),
    owed: percent(parts.owed),
    overTarget: percent(parts.overTarget),
  };
}
