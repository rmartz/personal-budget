import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { GoalFigures } from "@/components/goals/GoalFigures";

const meta: Meta<typeof GoalFigures> = {
  component: GoalFigures,
  title: "Goals/GoalFigures",
};

export default meta;
type Story = StoryObj<typeof GoalFigures>;

const goal = {
  id: "vacation",
  ledgerId: "emergency-fund",
  name: "Vacation",
  targetAmount: 3000,
  fundedAmount: 650,
  owedAmount: 0,
  priority: 2,
  purchases: [],
  closedPeriods: [],
};

export const Open: Story = { args: { goal } };

/** Spending moves money from funded to spent: the funded figure stays. */
export const PartlySpent: Story = {
  args: {
    goal: {
      ...goal,
      purchases: [{ id: "airfare", amount: 400, date: "2026-03-09" }],
    },
  },
};

export const Closed: Story = {
  args: {
    goal: {
      ...goal,
      closedAt: "2026-03-09",
      fundedAmount: 400,
      purchases: [{ id: "airfare", amount: 400, date: "2026-03-09" }],
    },
  },
};
