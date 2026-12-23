import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ExpenseSummary } from "@/components/expenses/ExpenseSummary";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const meta: Meta<typeof ExpenseSummary> = {
  component: ExpenseSummary,
  title: "Expenses/ExpenseSummary",
  args: {
    accounts: [
      {
        id: "checking",
        name: "Pursue Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
    ],
    cards: [{ id: "rewards", name: "Rewards Card" }],
    expense: {
      id: "electric",
      name: "Electric Bill",
      typicalAmount: 120,
    },
  },
};

export default meta;
type Story = StoryObj<typeof ExpenseSummary>;

export const ShortTerm: Story = {};

export const PaidFromAnAccount: Story = {
  args: {
    expense: {
      id: "rent",
      name: "Rent",
      payingAccountId: "checking",
      typicalAmount: 900,
    },
  },
};

export const ChargedToACard: Story = {
  args: {
    expense: {
      cardId: "rewards",
      id: "gym",
      name: "Gym Membership",
      typicalAmount: 40,
    },
  },
};
