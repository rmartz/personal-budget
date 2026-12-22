import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { UpdateBalanceDialog } from "@/components/month-balances/UpdateBalanceDialog";

const meta: Meta<typeof UpdateBalanceDialog> = {
  component: UpdateBalanceDialog,
  title: "MonthBalances/UpdateBalanceDialog",
  args: {
    month: "December 2026",
    name: "Everyday Checking",
    onClose: () => undefined,
    onSubmit: () => Promise.resolve(),
  },
};

export default meta;
type Story = StoryObj<typeof UpdateBalanceDialog>;

/** An account with no balance yet this month. */
export const Empty: Story = {
  args: { fields: [{ id: "balance", label: "Balance" }] },
};

/** An account whose balance was already entered this month. */
export const Entered: Story = {
  args: { fields: [{ amount: 2450.5, id: "balance", label: "Balance" }] },
};

/** A credit card's two balances. */
export const CreditCard: Story = {
  args: {
    fields: [
      {
        amount: 820,
        id: "statementBalance",
        label: "Statement balance",
        nonNegative: true,
      },
      { id: "totalBalance", label: "Total balance", nonNegative: true },
    ],
    name: "Rewards Card",
  },
};
