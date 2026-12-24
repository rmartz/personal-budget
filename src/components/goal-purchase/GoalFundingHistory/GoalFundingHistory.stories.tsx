import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { GoalFundingHistory } from "@/components/goal-purchase/GoalFundingHistory";

const meta: Meta<typeof GoalFundingHistory> = {
  component: GoalFundingHistory,
  title: "GoalPurchase/GoalFundingHistory",
};

export default meta;
type Story = StoryObj<typeof GoalFundingHistory>;

export const Funded: Story = {
  args: {
    entries: [
      { amount: 50, date: "2026-12-20", kind: "returned" },
      {
        amount: 200,
        date: "2026-12-02",
        description: "Birthday money for the trip",
        kind: "earmark",
      },
      { amount: 450, date: "2026-02-01", kind: "share" },
      { amount: 300, date: "2026-01-01", kind: "opening" },
    ],
  },
};

export const NothingYet: Story = { args: { entries: [] } };
