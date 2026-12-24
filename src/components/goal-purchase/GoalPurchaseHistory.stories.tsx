import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { GoalPurchaseHistory } from "@/components/goal-purchase/GoalPurchaseHistory";

const meta: Meta<typeof GoalPurchaseHistory> = {
  component: GoalPurchaseHistory,
  title: "GoalPurchase/GoalPurchaseHistory",
  args: {
    goalName: "Vacation",
    purchaseEntries: {
      "tx-1": {
        amount: 400,
        date: "2026-03-09",
        description: "Airfare",
        notes: "Booking ref QX4T7B",
      },
    },
    purchases: [
      { id: "p1", amount: 400, date: "2026-03-09", transactionId: "tx-1" },
    ],
    onDeletePurchase: fn(),
    onEditPurchase: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof GoalPurchaseHistory>;

export const Default: Story = {};

export const ReadOnly: Story = { args: { isReadOnly: true } };
