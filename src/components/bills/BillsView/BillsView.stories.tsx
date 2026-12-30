import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { BillsView } from "@/components/bills/BillsView";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

/** Name, Ledger, next due date and amount; "est." marks a varying Bill's. */
const SAMPLE_BILLS = (
  [
    ["Rent", "Home", "2027-01-01", 1800, false],
    ["Phone", "Household", "2027-01-02", 60, false],
    ["Cleaning", "Household", "2027-01-06", 40, true],
    ["Gym Membership", "Household", "2027-01-08", 35, false],
    ["Internet", "Home", "2027-01-08", 75, false],
    ["Water", "Home", "2027-01-10", 90, true],
    ["Streaming Service", "Household", "2027-01-12", 15.99, false],
    ["Gas", "Home", "2027-01-15", 110, true],
    ["Electric Bill", "Home", "2027-01-20", 120, true],
    ["Renters Insurance", "Home", "2027-01-22", 18, false],
    ["Car Insurance", "Car Maintenance", "2027-03-03", 600, false],
    ["Vehicle Registration", "Car Maintenance", "2027-05-14", 145, true],
  ] as const
).map(([name, ledgerName, dueOn, amount, estimated], index) =>
  makeBillEntry({
    bill: { id: `bill-${String(index)}`, name, periodAmount: amount },
    facts: {
      nextPayment: { amount, dueOn, estimated },
      overdraws: name === "Water",
    },
    ledgerName,
  }),
);

const meta: Meta<typeof BillsView> = {
  args: {
    accounts: [
      {
        id: "thrift",
        name: "Thrift Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
    ],
    bills: SAMPLE_BILLS,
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

export const ManyBills: Story = {};

export const Empty: Story = { args: { bills: [] } };

export const Loading: Story = { args: { bills: [], isLoading: true } };

export const LoadError: Story = { args: { bills: [], hasError: true } };
