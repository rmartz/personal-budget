import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { BillsView } from "@/components/bills/BillsView";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const meta: Meta<typeof BillsView> = {
  args: {
    accounts: [
      {
        id: "thrift",
        name: "Thrift Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
    ],
    bills: [
      makeBillEntry({
        bill: {
          bill: {
            isFixed: true,
            nextDueOn: "2027-02-01",
            payingAccountId: "thrift",
          },
          cadence: { anchorOn: "2027-01-01", every: 1, unit: "month" },
          id: "rent",
          name: "Rent",
          periodAmount: 1800,
        },
        facts: {
          heldAmount: 1800,
          nextPayment: { amount: 1800, dueOn: "2027-02-01", estimated: false },
        },
      }),
      makeBillEntry(),
      makeBillEntry({
        bill: {
          bill: { nextDueOn: "2027-02-10" },
          cadence: { anchorOn: "2027-02-10", every: 3, unit: "month" },
          id: "water",
          ledgerId: "household",
          name: "Water",
          periodAmount: 90,
        },
        facts: {
          heldAmount: 30,
          nextPayment: { amount: 90, dueOn: "2027-02-10", estimated: true },
          overdraws: true,
        },
        ledgerName: "Household",
      }),
    ],
    cards: [],
    onAdd: fn(),
    onDelete: fn(),
    onEdit: fn(),
  },
  component: BillsView,
  parameters: { layout: "fullscreen" },
  title: "Bills/BillsView",
};

export default meta;
type Story = StoryObj<typeof BillsView>;

export const TwoLedgers: Story = {};

export const Empty: Story = { args: { bills: [] } };

export const Loading: Story = { args: { bills: [], isLoading: true } };

export const LoadError: Story = { args: { bills: [], hasError: true } };
