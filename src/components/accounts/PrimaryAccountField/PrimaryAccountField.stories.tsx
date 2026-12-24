import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { PrimaryAccountField } from "@/components/accounts/PrimaryAccountField";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const meta: Meta<typeof PrimaryAccountField> = {
  title: "Accounts/PrimaryAccountField",
  component: PrimaryAccountField,
};

export default meta;

type Story = StoryObj<typeof PrimaryAccountField>;

/** No account chosen, so Reconcile picks it. */
export const LetReconcilePick: Story = {
  args: {
    accounts: [
      {
        id: "pursue",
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
    onPrimaryAccountChange: () => Promise.resolve(),
  },
};

/** Pursue Checking is chosen, so balance changes never move it. */
export const Chosen: Story = {
  args: { ...LetReconcilePick.args, chosenAccountId: "pursue" },
};

/** Saving the choice failed. */
export const SaveFailed: Story = {
  args: {
    ...LetReconcilePick.args,
    onPrimaryAccountChange: () => Promise.reject(new Error("offline")),
  },
};
