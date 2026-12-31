import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { BillDetailView } from "@/components/bills/BillDetailView";
import { makeBillHistory } from "@/lib/bills/bill-tests/entry-fixtures";

const meta: Meta<typeof BillDetailView> = {
  args: {
    accounts: [],
    cards: [],
    history: makeBillHistory(),
    onDelete: fn(),
    onEdit: fn(),
    onEditPayment: fn(),
    onSkipPayment: fn(),
  },
  component: BillDetailView,
  parameters: { layout: "fullscreen" },
  title: "Bills/BillDetailView",
};

export default meta;
type Story = StoryObj<typeof BillDetailView>;

export const Default: Story = {};

export const NoPayments: Story = {
  args: { history: { ...makeBillHistory(), payments: [] } },
};

/** Its Ledger couldn't be read, so payments can be skipped but not edited. */
export const LedgerError: Story = {
  args: { hasLedgerError: true, onEditPayment: undefined },
};

export const Loading: Story = {
  args: { history: undefined, isLoading: true },
};

export const LoadError: Story = {
  args: { hasError: true, history: undefined },
};

export const NotFound: Story = { args: { history: undefined } };
