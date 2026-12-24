import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { AccountsView } from "@/components/accounts/AccountsView";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const meta: Meta<typeof AccountsView> = {
  component: AccountsView,
  title: "Accounts/AccountsView",
  args: {
    accounts: [],
    balances: {},
    canUpdateBalance: true,
    currentMonth: "2026-12",
    onAddAccount: () => undefined,
    onAddCreditCard: () => undefined,
    onDeleteAccount: () => undefined,
    onEditAccount: () => undefined,
    onPrimaryAccountChange: () => Promise.resolve(),
    onUpdateBalance: () => undefined,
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
        id: "5",
        name: "Holdout Credit Union",
        targetFloat: 500,
        tier: ReconciliationAccountTier.ShortTerm,
      },
    ],
    // Fresh (this month), Recent (last month: a tooltip, not faded), none
    // yet, and Stale (two months back: faded, with a tooltip). Investment
    // accounts take none.
    balances: {
      "1": { amount: 4257, month: "2026-12" },
      "2": { amount: 18250.5, month: "2026-11" },
      "5": { amount: 912.4, month: "2026-10" },
    },
    // Only Pursue Checking has this month's balance: it offers Update, the
    // rest offer Record.
    recordedAccountIds: new Set(["1"]),
  },
};

/** Reconcile picked Pursue Checking as the Primary account this month (#1212). */
export const PrimaryDynamic: Story = {
  args: { ...Populated.args, primary: { accountId: "1", inferred: true } },
};

/** The user pinned Holdout Credit Union as the Primary account (#1212). */
export const PrimaryPinned: Story = {
  args: {
    ...Populated.args,
    chosenPrimaryAccountId: "5",
    primary: { accountId: "5", inferred: false },
  },
};

/** This month isn't fully entered, so Reconcile hasn't picked yet (#1212). */
export const PrimaryNotYetPicked: Story = {
  args: Populated.args,
};

/**
 * One Everyday Account: it is the Primary, with nothing to choose until a
 * second one is added.
 */
export const PrimaryOnlyEveryday: Story = {
  args: {
    ...Populated.args,
    accounts: Populated.args?.accounts?.filter((a) => a.id !== "5"),
  },
};

/** The balances haven't loaded yet: only the reserves show. */
export const BalancesNotLoaded: Story = {
  args: { ...Populated.args, balances: undefined },
};

export const Loading: Story = {
  args: { isLoading: true },
};

export const LoadError: Story = {
  args: { hasError: true },
};

/** The balances failed to load. */
export const BalancesUnavailable: Story = {
  args: { ...Populated.args, balances: "unavailable" },
};
