import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { ReconciliationExpenseType } from "@/lib/firebase/schema/reconciliation-expenses";

import { AccountsView } from "./AccountsView";

const meta: Meta<typeof AccountsView> = {
  component: AccountsView,
  title: "Accounts/AccountsView",
};

export default meta;
type Story = StoryObj<typeof AccountsView>;

export const Empty: Story = {
  args: {
    accounts: [],
    expenseAmounts: {},
    expenses: [],
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onAddAccount: () => {},
  },
};

export const Populated: Story = {
  args: {
    accounts: [
      {
        id: "1",
        name: "Chase Checking",
        targetFloat: 2000,
        tier: ReconciliationAccountTier.ShortTerm,
      },
      {
        id: "2",
        name: "Ally Savings",
        targetFloat: 5000,
        tier: ReconciliationAccountTier.Reserve,
      },
      {
        id: "3",
        name: "Vanguard Money Market",
        tier: ReconciliationAccountTier.LongTerm,
      },
      {
        id: "4",
        name: "Fidelity 401k",
        tier: ReconciliationAccountTier.Investment,
      },
    ],
    expenseAmounts: { "1": 2000 },
    expenses: [
      {
        id: "1",
        name: "Rent",
        type: ReconciliationExpenseType.StatementBalance,
        typicalAmount: 2000,
      },
      {
        id: "2",
        name: "Internet",
        type: ReconciliationExpenseType.StatementBalance,
        typicalAmount: 60,
      },
      {
        id: "3",
        name: "Groceries",
        type: ReconciliationExpenseType.RunningBalance,
        typicalAmount: 600,
      },
    ],
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onAddAccount: () => {},
  },
};

export const Loading: Story = {
  args: { ...Empty.args, isLoading: true },
};

export const LoadError: Story = {
  args: { ...Empty.args, hasError: true },
};
