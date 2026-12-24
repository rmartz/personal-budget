import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { GoalPurchaseSummary } from "@/components/goal-purchase/GoalPurchaseSummary";

const meta: Meta<typeof GoalPurchaseSummary> = {
  component: GoalPurchaseSummary,
  title: "GoalPurchase/GoalPurchaseSummary",
};

export default meta;
type Story = StoryObj<typeof GoalPurchaseSummary>;

export const NothingSpent: Story = {
  args: {
    purchaseEntries: {
      t1: {
        description: "Airfare",
        notes: "Lisbon, return. Booking ref QX4T7B",
      },
      t2: { description: "Airport transfer" },
    },
    purchases: [],
  },
};

export const PartlySpent: Story = {
  args: {
    purchaseEntries: {
      t1: {
        description: "Airfare",
        notes: "Lisbon, return. Booking ref QX4T7B",
      },
      t2: { description: "Airport transfer" },
    },
    purchases: [
      {
        id: "p1",
        amount: 640,
        date: "2026-03-09",
        transactionId: "t1",
      },
      {
        id: "p2",
        amount: 85.5,
        date: "2026-04-02",
        transactionId: "t2",
      },
    ],
  },
};

/** A goal's single purchase shows on its own, not as a one-row list. */
export const OnePurchase: Story = {
  args: {
    ...PartlySpent.args,
    purchases: PartlySpent.args?.purchases?.slice(0, 1),
  },
};
