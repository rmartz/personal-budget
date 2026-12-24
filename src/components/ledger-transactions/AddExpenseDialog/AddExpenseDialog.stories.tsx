import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { AddExpenseDialog } from "@/components/ledger-transactions/AddExpenseDialog";
import type { GoalPickerOption } from "@/components/ledger-transactions/GoalPickerField";
import { makeSpendLedger } from "@/lib/ledgers/spend-outcome-tests/fixtures";

const budgets: GoalPickerOption[] = [
  { id: "food", name: "Eating Out", kind: "budget", createdAt: "2026-01-01" },
  { id: "fuel", name: "Fuel", kind: "budget", createdAt: "2026-01-01" },
];

const meta: Meta<typeof AddExpenseDialog> = {
  component: AddExpenseDialog,
  title: "Ledgers/AddExpenseDialog",
  args: {
    open: true,
    isSubmitting: false,
    ledgerName: "Car Maintenance",
    onClose: () => undefined,
    onSubmit: () => Promise.resolve(),
  },
};

export default meta;
type Story = StoryObj<typeof AddExpenseDialog>;

export const Default: Story = {};

/** Before the Ledger's name is known, the title names no Ledger. */
export const WithoutLedgerName: Story = { args: { ledgerName: undefined } };

export const Submitting: Story = {
  args: {
    isSubmitting: true,
  },
};

export const SubmitError: Story = {
  args: {
    onSubmit: () => Promise.reject(new Error("Firebase error")),
  },
};

/** A ledger with budgets: the expense can name one it was spent from. */
export const WithBudgets: Story = { args: { budgets } };

/**
 * A ledger with $30.00 cash and $50.00 invested, and Eating Out with $20.00
 * left this month: pick Eating Out and enter $60.00 or $100.00 to see what the
 * spend does before it is saved (#1217).
 */
export const WithSpendNotes: Story = {
  args: {
    budgetAvailable: { amounts: { food: 20, fuel: 0 }, month: "2026-12" },
    budgets,
    ledgerSpend: makeSpendLedger(30, 50),
  },
};
