import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { HoldingSettlementField } from "@/components/investments/HoldingSettlementField";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const meta: Meta<typeof HoldingSettlementField> = {
  title: "Investments/HoldingSettlementField",
  component: HoldingSettlementField,
};

export default meta;

type Story = StoryObj<typeof HoldingSettlementField>;

const accounts = [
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
  { id: "mm", name: "Money Market", tier: ReconciliationAccountTier.LongTerm },
];

export const ChosenByReconcile: Story = {
  args: { accounts, settlementAccountId: undefined },
};

export const OneAccount: Story = {
  args: { accounts, settlementAccountId: "thrift" },
};

export const NotLoaded: Story = {
  args: { accounts: undefined, settlementAccountId: undefined },
};
