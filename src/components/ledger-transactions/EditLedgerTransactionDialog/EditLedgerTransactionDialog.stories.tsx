import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { EditLedgerTransactionDialog } from "@/components/ledger-transactions/EditLedgerTransactionDialog";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

const { bill } = makeBillEntry({
  bill: { bill: { nextDueOn: "2027-09-03" } },
});

const meta: Meta<typeof EditLedgerTransactionDialog> = {
  args: {
    isSubmitting: false,
    onClose: fn(),
    onSubmit: fn(),
    outcomeInput: {
      ledger: {},
      posted: [],
      postedThrough: "2027-01-15",
      records: [bill],
      scheduled: [],
    },
    shownRecords: [bill],
    transaction: {
      amount: 600,
      billDueOn: "2027-03-03",
      createdAt: new Date("2027-01-01T12:00:00Z"),
      date: "2027-03-03",
      description: "Car Insurance",
      estimated: true,
      goalId: bill.id,
      id: "insurance_2027-03-03",
      ledgerId: bill.ledgerId,
      order: "a0",
      type: BudgetLedgerTransactionType.Expense,
    },
  },
  component: EditLedgerTransactionDialog,
  title: "Ledgers/EditLedgerTransactionDialog",
};

export default meta;
type Story = StoryObj<typeof EditLedgerTransactionDialog>;

/** A varying Bill's payment still to come, at the Bill's estimate. */
export const BillPayment: Story = {};

/** An Expense, with the Budgets of its Ledger to pick from. */
export const Expense: Story = {
  args: {
    budgetOptions: [{ id: "groceries", kind: "budget", name: "Groceries" }],
    transaction: {
      amount: 42.5,
      createdAt: new Date("2027-01-01T12:00:00Z"),
      date: "2027-01-10",
      description: "Market",
      goalId: "groceries",
      id: "market",
      ledgerId: bill.ledgerId,
      order: "a0",
      type: BudgetLedgerTransactionType.Expense,
    },
  },
};
