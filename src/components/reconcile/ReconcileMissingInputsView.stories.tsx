import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { ReconciliationExpenseType } from "@/lib/firebase/schema/reconciliation-expenses";

import { ReconcileMissingInputsView } from "./ReconcileMissingInputsView";

const meta: Meta<typeof ReconcileMissingInputsView> = {
  title: "Reconcile/ReconcileMissingInputsView",
  component: ReconcileMissingInputsView,
};

export default meta;

type Story = StoryObj<typeof ReconcileMissingInputsView>;

export const AccountsAndExpenses: Story = {
  args: {
    accounts: [
      { id: "a1", name: "Checking", tier: ReconciliationAccountTier.ShortTerm },
      {
        id: "a2",
        name: "Brokerage",
        tier: ReconciliationAccountTier.Investment,
      },
    ],
    completeness: {
      isComplete: false,
      missingAccountIds: ["a1", "a2"],
      missingExpenseIds: ["e1"],
    },
    expenses: [
      {
        id: "e1",
        name: "Rent",
        type: ReconciliationExpenseType.StatementBalance,
        typicalAmount: 1500,
      },
    ],
  },
};
