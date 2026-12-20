import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { AccountsView } from "@/components/accounts/AccountsView";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const meta: Meta<typeof AccountsView> = {
  component: AccountsView,
  title: "Accounts/AccountsView",
  args: {
    accounts: [],
    balances: {},
    currentMonth: "2026-12",
    onAddAccount: () => undefined,
    onDeleteAccount: () => undefined,
    onEditAccount: () => undefined,
  },
};

export default meta;
type Story = StoryObj<typeof AccountsView>;

export const Empty: Story = {};

export const Populated: Story = {
  args: {
    accounts: [
      {
        id: "1",
        name: "Pursue Checking",
        targetFloat: 2000,
        tier: ReconciliationAccountTier.ShortTerm,
      },
      {
        id: "2",
        name: "Alley Savings",
        targetFloat: 5000,
        tier: ReconciliationAccountTier.Reserve,
      },
      {
        id: "3",
        name: "Rearguard Money Market",
        tier: ReconciliationAccountTier.LongTerm,
      },
      {
        id: "4",
        name: "Employer 401k",
        tier: ReconciliationAccountTier.Investment,
      },
    ],
    // This month, an older month, none yet, and a holding's.
    balances: {
      "1": { amount: 4257, month: "2026-12" },
      "2": { amount: 18250.5, month: "2026-11" },
      "4": { amount: 61000, month: "2026-12" },
    },
  },
};

/** The balances haven't loaded, or failed to: only the reserves show. */
export const BalancesNotLoaded: Story = {
  args: { ...Populated.args, balances: undefined },
};

export const Loading: Story = {
  args: { isLoading: true },
};

export const LoadError: Story = {
  args: { hasError: true },
};
