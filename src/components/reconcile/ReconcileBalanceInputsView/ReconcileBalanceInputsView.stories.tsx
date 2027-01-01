import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconcileBalanceInputsView } from "@/components/reconcile/ReconcileBalanceInputsView";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const meta: Meta<typeof ReconcileBalanceInputsView> = {
  args: {
    accountBalances: {},
    accounts: [
      {
        id: "1",
        name: "Pursue Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
      {
        id: "2",
        name: "Alley Savings",
        tier: ReconciliationAccountTier.Reserve,
      },
    ],
    enteredOn: { "1": "2026-12-10", "2": "2026-12-01" },
    onAccountBalanceChange: () => undefined,
    onAccountBalanceReenter: () => undefined,
    today: "2026-12-10",
  },
  component: ReconcileBalanceInputsView,
  title: "Reconcile/ReconcileBalanceInputsView",
};

export default meta;
type Story = StoryObj<typeof ReconcileBalanceInputsView>;

export const EmptyState: Story = { args: { accounts: [] } };

export const NothingEntered: Story = {};

export const Entered: Story = {
  args: { accountBalances: { "1": 4200, "2": 18500 } },
};

/** Bills only a mark counts as paid must be out of the balance (#1352). */
export const PaidBills: Story = {
  args: {
    accountBalances: { "1": 3200, "2": 18500 },
    markedPaidBills: { "1": { amount: 1800, isBalanceOutdated: false } },
  },
};

/** A Bill was marked paid since the balance was entered (#1384). */
export const OutOfDate: Story = {
  args: {
    accountBalances: { "1": 4200, "2": 18500 },
    enteredOn: { "1": "2026-12-01", "2": "2026-12-01" },
    markedPaidBills: { "1": { amount: 1800, isBalanceOutdated: true } },
  },
};
