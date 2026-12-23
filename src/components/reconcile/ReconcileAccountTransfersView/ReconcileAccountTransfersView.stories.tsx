import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconcileAccountTransfersView } from "@/components/reconcile/ReconcileAccountTransfersView";

const accounts = [
  { id: "checking", name: "Pursue Checking" },
  { id: "thrift", name: "Thrift Checking" },
  { id: "savings", name: "Alley Savings" },
  { id: "mm", name: "Money Market" },
];

const meta: Meta<typeof ReconcileAccountTransfersView> = {
  args: { accounts, primaryAccountId: "checking", primaryInferred: true },
  component: ReconcileAccountTransfersView,
  title: "Reconcile/ReconcileAccountTransfersView",
};

export default meta;
type Story = StoryObj<typeof ReconcileAccountTransfersView>;

export const ThroughPrimary: Story = {
  args: {
    transfers: [
      { amount: 500, fromAccountId: "thrift", toAccountId: "checking" },
      { amount: 1200, fromAccountId: "checking", toAccountId: "savings" },
      { amount: 300, fromAccountId: "mm", toAccountId: "checking" },
    ],
  },
};

export const WithBuy: Story = {
  args: {
    trade: "buy",
    tradeAccountId: "mm",
    tradeAmount: 450,
    transfers: [
      { amount: 500, fromAccountId: "thrift", toAccountId: "checking" },
    ],
  },
};

export const WithSale: Story = {
  args: {
    trade: "sell",
    tradeAccountId: "mm",
    tradeAmount: 800,
    transfers: [{ amount: 800, fromAccountId: "mm", toAccountId: "checking" }],
  },
};

export const NothingNeeded: Story = {
  args: { transfers: [] },
};

export const NothingToMove: Story = {
  args: { belowTarget: true, transfers: [] },
};

export const DeletedAccount: Story = {
  args: {
    transfers: [
      { amount: 200, fromAccountId: "gone", toAccountId: "checking" },
    ],
  },
};
