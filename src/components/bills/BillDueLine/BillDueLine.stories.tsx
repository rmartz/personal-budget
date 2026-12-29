import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { BillDueLine } from "@/components/bills/BillDueLine";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";

const meta: Meta<typeof BillDueLine> = {
  args: { facts: makeBillEntry().facts },
  component: BillDueLine,
  title: "Bills/BillDueLine",
};

export default meta;
type Story = StoryObj<typeof BillDueLine>;

export const Default: Story = {};

export const Estimated: Story = {
  args: {
    facts: makeBillEntry({
      facts: {
        nextPayment: { amount: 60, dueOn: "2027-03-03", estimated: true },
      },
    }).facts,
  },
};

export const OverdrawsLedger: Story = {
  args: { facts: makeBillEntry({ facts: { overdraws: true } }).facts },
};
