import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { GoalProgressBar } from "@/components/goals/GoalProgressBar";
import { computeGoalProgress } from "@/lib/goal-progress";

const meta: Meta<typeof GoalProgressBar> = {
  component: GoalProgressBar,
  title: "Goals/GoalProgressBar",
};

export default meta;
type Story = StoryObj<typeof GoalProgressBar>;

function barArgs(
  fundedAmount: number,
  spentAmount: number,
  targetAmount: number,
) {
  const purchases =
    spentAmount > 0
      ? [{ amount: spentAmount, date: "2026-03-09", id: "p1" }]
      : [];
  return {
    progress: computeGoalProgress({
      fundedAmount,
      owedAmount: 0,
      purchases,
      targetAmount,
    }),
    targetAmount,
  };
}

export const Unfunded: Story = { args: barArgs(0, 0, 10000) };

export const PartiallyFunded: Story = { args: barArgs(3500, 0, 10000) };

export const MostlyFunded: Story = { args: barArgs(9200, 0, 10000) };

export const FullyFunded: Story = { args: barArgs(10000, 0, 10000) };

export const OverFunded: Story = { args: barArgs(10500, 0, 10000) };

export const NoTarget: Story = { args: barArgs(0, 0, 0) };

export const PartlySpent: Story = { args: barArgs(1200, 725.5, 3000) };

export const FullySpent: Story = { args: barArgs(3000, 3000, 3000) };

/** Purchases well past the target: over target, in the warning colour. */
export const Overspent: Story = { args: barArgs(7228.96, 7228.96, 3000) };

export const SlightlyOverspent: Story = { args: barArgs(3150, 3150, 3000) };

export const TargetAboveCashCap: Story = {
  args: { ...barArgs(800, 0, 1200), cashCap: 500 },
};

function owedArgs(
  fundedAmount: number,
  spentAmount: number,
  targetAmount: number,
) {
  const purchases = [
    { amount: spentAmount, date: "2026-03-09", id: "p1", transactionId: "t1" },
  ];
  return {
    progress: computeGoalProgress({
      fundedAmount,
      owedAmount: spentAmount - fundedAmount,
      purchases,
      targetAmount,
    }),
    targetAmount,
  };
}

/** Bought ahead of its funding: later deposits repay it at its priority. */
export const Owed: Story = { args: owedArgs(400, 1000, 1000) };

/**
 * Under target and owed: $900 funded, then a $3,000 purchase against a
 * $9,000 target. Blue, then grey, then the empty track.
 */
export const OwedUnderTarget: Story = { args: owedArgs(900, 3000, 9000) };

/** Owed past its target: blue, grey to the target, then red past it. */
export const OwedOverTarget: Story = { args: owedArgs(400, 1500, 1000) };

/** Over target and fully repaid: blue to the target, then red past it. */
export const RepaidOverTarget: Story = { args: owedArgs(1500, 1500, 1000) };

/** Repaid past the target but still owed: no grey, yet $300 to repay. */
export const PartlyRepaidOverTarget: Story = {
  args: owedArgs(1200, 1500, 1000),
};
