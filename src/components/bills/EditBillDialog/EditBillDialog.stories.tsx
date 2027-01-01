import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen, userEvent, within } from "storybook/test";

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

/** A lower amount says where the money it no longer needs goes. */
export const LowerAmount: Story = {
  play: async () => {
    const amount = await screen.findByLabelText(BILL_DIALOG_COPY.amountLabel);
    await userEvent.clear(amount);
    await userEvent.type(amount, "100");
    await screen.findByText(BILL_DIALOG_COPY.needsLessNote);
  },
};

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
