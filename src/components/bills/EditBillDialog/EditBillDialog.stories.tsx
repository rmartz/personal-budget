import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { BILL_DELETE_DIALOG_COPY } from "@/components/bills/BillDeleteDialog";
import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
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

/** Delete bill asks first, over the dimmed form. */
export const ConfirmingDelete: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole("button", { name: BILL_DIALOG_COPY.deleteButton }),
    );
    await expect(
      await body.findByText(BILL_DELETE_DIALOG_COPY.title),
    ).toBeDefined();
  },
};
