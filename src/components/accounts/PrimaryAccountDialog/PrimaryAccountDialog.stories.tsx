import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { PrimaryAccountDialog } from "@/components/accounts/PrimaryAccountDialog";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const meta: Meta<typeof PrimaryAccountDialog> = {
  title: "Accounts/PrimaryAccountDialog",
  component: PrimaryAccountDialog,
  args: {
    candidates: [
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
    ],
    onClose: fn(),
    onPrimaryAccountChange: fn(() => Promise.resolve()),
  },
};

export default meta;

type Story = StoryObj<typeof PrimaryAccountDialog>;

/** Nothing pinned, so Reconcile picks it. */
export const LetReconcilePick: Story = {};

/** Pursue Checking is pinned. */
export const Pinned: Story = { args: { chosenAccountId: "pursue" } };
