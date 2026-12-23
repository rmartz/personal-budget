import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ExpensePaidFromField } from "@/components/expenses/ExpensePaidFromField";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const meta: Meta<typeof ExpensePaidFromField> = {
  title: "Expenses/ExpensePaidFromField",
  component: ExpensePaidFromField,
};

export default meta;

type Story = StoryObj<typeof ExpensePaidFromField>;

export const AnyEverydayAccount: Story = {
  args: {
    accounts: [
      {
        id: "checking",
        name: "Pursue Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
      {
        id: "thrift",
        name: "Thrift Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
      {
        id: "savings",
        name: "Alley Savings",
        tier: ReconciliationAccountTier.Reserve,
      },
    ],
    cards: [
      { id: "rewards", name: "Rewards Card" },
      { id: "store", name: "Store card" },
    ],
    onPaidFromChange: () => undefined,
    paidFrom: { kind: "everyday" },
  },
};

export const OneAccount: Story = {
  args: {
    ...AnyEverydayAccount.args,
    paidFrom: { accountId: "thrift", kind: "account" },
  },
};

export const ChargedToCard: Story = {
  args: {
    ...AnyEverydayAccount.args,
    paidFrom: { cardId: "rewards", kind: "card" },
  },
};

export const NotLoaded: Story = {
  args: { ...AnyEverydayAccount.args, cards: undefined },
};
