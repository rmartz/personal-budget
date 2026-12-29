import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { BillLedgerField } from "@/components/bills/AddBillDialog";

const meta: Meta<typeof BillLedgerField> = {
  args: {
    ledgerId: "home",
    ledgers: [
      { id: "home", name: "Home" },
      { id: "household", name: "Household" },
    ],
    onLedgerIdChange: fn(),
  },
  component: BillLedgerField,
  title: "Bills/BillLedgerField",
};

export default meta;
type Story = StoryObj<typeof BillLedgerField>;

export const Default: Story = {};
