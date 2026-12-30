import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconcileBillHolds } from "@/components/reconcile/ReconcileBillHolds";

const meta: Meta<typeof ReconcileBillHolds> = {
  args: {
    holds: [
      {
        accountId: "thrift",
        accountName: "Thrift Checking",
        amount: 4200,
        month: "2026-12",
      },
      {
        accountId: "pursue",
        accountName: "Pursue Checking",
        amount: 310,
        month: "2027-01",
      },
    ],
  },
  component: ReconcileBillHolds,
  title: "Reconcile/ReconcileBillHolds",
};
export default meta;

type Story = StoryObj<typeof ReconcileBillHolds>;

export const TwoMonths: Story = {};

export const Closed: Story = { args: { isClosed: true } };
