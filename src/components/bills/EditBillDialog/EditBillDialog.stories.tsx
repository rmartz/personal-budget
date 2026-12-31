import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { EditBillDialog } from "@/components/bills/EditBillDialog";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";

const { bill, facts } = makeBillEntry();

const meta: Meta<typeof EditBillDialog> = {
  args: {
    accounts: [],
    bill,
    cards: [],
    facts,
    onDelete: fn(),
    onOpenChange: fn(),
    onSubmit: fn(() => Promise.resolve()),
    open: true,
  },
  component: EditBillDialog,
  title: "Bills/EditBillDialog",
};

export default meta;
type Story = StoryObj<typeof EditBillDialog>;

export const Default: Story = {};
