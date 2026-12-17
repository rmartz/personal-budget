import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";

/**
 * Where a goal stands against its target: still being funded, funded in full,
 * owed for purchases made ahead of its funding, or with purchases past its
 * target. An owed goal reads as owed until it is repaid, whatever else is
 * true of it. An overspent goal that is repaid is also covered in full, but
 * it reads as overspent, never as funded.
 */
export type GoalStanding = "funded" | "funding" | "overspent" | "owed";

export interface GoalProgress {
  /**
   * What has been set aside for the goal so far, spent or not. A purchase
   * not in the ledger (planned ahead) also counts as covered.
   */
  coveredAmount: number;
  /** Set aside for the goal and not yet spent. */
  fundedAvailable: number;
  /**
   * The share of the target covered, as a whole percentage: held at 99 until
   * the target is reached, so it reads 100 only once it is.
   */
  fundedPercent: number;
  /**
   * Purchases have used up the target, or gone past it. Only a fact about the
   * goal: a goal is done when its owner closes it, so this never means it
   * should close.
   */
  isFullySpent: boolean;
  /**
   * What still has to be set aside: up to the target, or up to what was spent
   * if more, so it includes anything owed.
   */
  leftToFund: number;
  /** What is left of the target to spend. */
  leftToSpend: number;
  /**
   * What the goal's ledger purchases cost beyond its funding, still to be
   * repaid from later deposits at its own priority; 0 once repaid.
   */
  owedAmount: number;
  /** How far purchases have gone past the target; 0 until they do. */
  overTargetAmount: number;
  /** The target less what was spent; negative once spending passes it. */
  remainingTarget: number;
  /** Total of the goal's purchases. */
  spentAmount: number;
  standing: GoalStanding;
}

function goalStanding(
  targetAmount: number,
  coveredAmount: number,
  owedAmount: number,
  overTargetAmount: number,
): GoalStanding {
  if (owedAmount > 0) return "owed";
  if (overTargetAmount > 0) return "overspent";
  return targetAmount > 0 && coveredAmount >= targetAmount
    ? "funded"
    : "funding";
}

function fundedPercent(
  standing: GoalStanding,
  capAmount: number,
  coveredAmount: number,
): number {
  if (standing === "funded" || standing === "overspent") return 100;
  return capAmount > 0
    ? Math.min(99, Math.floor((coveredAmount / capAmount) * 100))
    : 0;
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Derives a goal's figures from its target, its funding (derived from its
 * ledger, see `computeLedgerGoalFunding`) and its purchases.
 *
 * `fundedAmount` counts everything set aside for the goal, spent or not, so a
 * purchase moves money from "funded" to "spent" without changing what is left
 * to fund. A ledger purchase beyond the goal's funding that unassigned money
 * couldn't cover leaves the goal owed: its funding stays below what it spent
 * until later deposits repay it, so the goal is funded up to the larger of
 * its target and what it spent. A purchase not linked to a ledger expense
 * (planned ahead) is not in the replay, so it counts as covered rather than
 * owed, and it still uses up the target.
 */
export function computeGoalProgress(
  goal: Pick<FundedSavingsGoal, "fundedAmount" | "purchases" | "targetAmount">,
): GoalProgress {
  const total = (purchases: FundedSavingsGoal["purchases"]) =>
    roundCents(purchases.reduce((sum, purchase) => sum + purchase.amount, 0));
  const spentAmount = total(goal.purchases);
  const ledgerSpent = total(
    goal.purchases.filter((purchase) => purchase.transactionId !== undefined),
  );
  const owedAmount = Math.max(0, roundCents(ledgerSpent - goal.fundedAmount));
  const coveredAmount = roundCents(
    Math.max(goal.fundedAmount, spentAmount) - owedAmount,
  );
  const capAmount = Math.max(goal.targetAmount, spentAmount);
  const remainingTarget = roundCents(goal.targetAmount - spentAmount);
  const overTargetAmount = Math.max(0, -remainingTarget);
  const standing = goalStanding(
    goal.targetAmount,
    coveredAmount,
    owedAmount,
    overTargetAmount,
  );
  return {
    coveredAmount,
    fundedAvailable: roundCents(
      Math.max(goal.fundedAmount, spentAmount) - spentAmount,
    ),
    fundedPercent: fundedPercent(standing, capAmount, coveredAmount),
    isFullySpent: spentAmount > 0 && remainingTarget <= 0,
    leftToFund: Math.max(0, roundCents(capAmount - coveredAmount)),
    leftToSpend: Math.max(0, remainingTarget),
    owedAmount,
    overTargetAmount,
    remainingTarget,
    spentAmount,
    standing,
  };
}

/** A goal's progress bar, as percentages of the bar's full length. */
export interface GoalBarSegments {
  /** The funded segment, up to the target, never below zero. */
  funded: number;
  /** The funded segment past the target, shown once spending passes it. */
  overspent: number;
}

/**
 * Splits a goal's bar into its funded and overspent segments. The bar spans
 * the larger of the target and what was spent, and fills to what is funded:
 * up to the target in the first segment, past it in the second. An overspent
 * goal's bar shows its target funded and, after it, how far purchases went
 * past it; an owed goal's bar leaves empty what it still owes.
 */
export function goalBarSegments(
  progress: Pick<
    GoalProgress,
    "coveredAmount" | "fundedPercent" | "spentAmount" | "standing"
  >,
  targetAmount: number,
): GoalBarSegments {
  // Within its target, the bar is the funded share of the target, held below
  // 100 until it is reached (or, for an owed goal, repaid).
  if (progress.spentAmount <= targetAmount) {
    return { funded: progress.fundedPercent, overspent: 0 };
  }
  const span = progress.spentAmount;
  const covered = Math.min(progress.coveredAmount, span);
  const funded = Math.max(0, (Math.min(covered, targetAmount) / span) * 100);
  const overspent = Math.max(0, ((covered - targetAmount) / span) * 100);
  return { funded, overspent };
}

/**
 * What a goal would become with a new target: fully spent once its
 * purchases cover the target, else left with excess funding once the target
 * is below its funding (the replay hands the excess to the ledger's other open
 * goals). A target equal to the funding changes nothing worth noting.
 */
export function targetChangeOutcome(
  goal: Pick<FundedSavingsGoal, "fundedAmount" | "purchases">,
  targetAmount: number,
): "excess-funding" | "fully-spent" | undefined {
  const progress = computeGoalProgress({ ...goal, targetAmount });
  if (progress.isFullySpent) {
    return "fully-spent";
  }
  return targetAmount < progress.coveredAmount ? "excess-funding" : undefined;
}

/**
 * Whether a goal's target is above its ledger's cash cap. Deposits fund goals
 * in full, cash or invested, so such a goal's funding partly sits in the
 * ledger's investments, and buying it draws on them. Worth warning about only
 * while the goal is open.
 */
export function isTargetAboveCashCap(
  targetAmount: number,
  cashCap: number | undefined,
): cashCap is number {
  return cashCap !== undefined && targetAmount > cashCap;
}
