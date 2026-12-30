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
    onAccountBalanceChange: () => undefined,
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
