import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { BillSummary } from "@/components/bills/BillSummary";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const meta: Meta<typeof BillSummary> = {
  args: {
    accounts: [
      {
        id: "thrift",
        name: "Thrift Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
    ],
    cards: [{ id: "rewards", name: "Rewards Card" }],
    entry: makeBillEntry(),
  },
  component: BillSummary,
  title: "Bills/BillSummary",
};

export default meta;
type Story = StoryObj<typeof BillSummary>;

export const PaidFromPrimary: Story = {};

export const PaidFromAccount: Story = {
  args: {
    entry: makeBillEntry({
      bill: { bill: { nextDueOn: "2027-03-03", payingAccountId: "thrift" } },
    }),
  },
};

export const ChargedToCard: Story = {
  args: {
    entry: makeBillEntry({
      bill: { bill: { cardId: "rewards", nextDueOn: "2027-03-03" } },
    }),
  },
};

export const OverdrawsLedger: Story = {
  args: { entry: makeBillEntry({ facts: { overdraws: true } }) },
};
