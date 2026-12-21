import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { AddExpenseDialog } from "@/components/ledger-transactions/AddExpenseDialog";
import type { GoalPickerOption } from "@/components/ledger-transactions/GoalPickerField";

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
    onClose: () => undefined,
    onSubmit: () => Promise.resolve(),
  },
};

export default meta;
type Story = StoryObj<typeof AddExpenseDialog>;

export const Default: Story = {};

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
