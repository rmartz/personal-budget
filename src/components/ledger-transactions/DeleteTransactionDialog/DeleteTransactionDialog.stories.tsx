import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { DeleteTransactionDialog } from "@/components/ledger-transactions/DeleteTransactionDialog";

const meta: Meta<typeof DeleteTransactionDialog> = {
  component: DeleteTransactionDialog,
  title: "Ledgers/DeleteTransactionDialog",
  args: { open: true, onConfirm: fn(), onOpenChange: fn() },
};

export default meta;
type Story = StoryObj<typeof DeleteTransactionDialog>;

export const Default: Story = {};

export const GoalPurchase: Story = {
  args: { goalName: "Vacation" },
};

export const BillPayment: Story = { args: { billName: "Phone" } };

export const DeletedGoalPurchase: Story = { args: { isGoalDeleted: true } };

export const ClosedGoalClosingPurchase: Story = {
  args: { goalName: "Concert tickets", closedGoalPurchase: "closing" },
};

export const ClosedGoalOtherPurchase: Story = {
  args: { goalName: "Vacation", closedGoalPurchase: "other" },
};

/** A deposit whose delete takes the Ledger's cash below zero (#1264). */
export const DepositTakesCashBelowZero: Story = {
  args: { belowZero: 120 },
};
