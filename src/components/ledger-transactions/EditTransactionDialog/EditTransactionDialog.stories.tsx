import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { EditTransactionDialog } from "@/components/ledger-transactions/EditTransactionDialog";
import type { GoalPickerOption } from "@/components/ledger-transactions/GoalPickerField";

const budgets: GoalPickerOption[] = [
  { id: "food", name: "Eating Out", kind: "budget", createdAt: "2026-01-01" },
  { id: "fuel", name: "Fuel", kind: "budget", createdAt: "2026-01-01" },
];

const meta: Meta<typeof EditTransactionDialog> = {
  component: EditTransactionDialog,
  title: "Ledgers/EditTransactionDialog",
  args: {
    open: true,
    isSubmitting: false,
    onOpenChange: () => undefined,
    onSubmit: () => Promise.resolve(),
    initialDate: "2024-03-15",
    initialAmount: 42.5,
    initialDescription: "Coffee",
  },
};

export default meta;
type Story = StoryObj<typeof EditTransactionDialog>;

export const Default: Story = {};

export const WithNotes: Story = {
  args: {
    initialAmount: 400,
    initialDescription: "Airfare",
    initialNotes: "Lisbon, return. Booking ref QX4T7B",
  },
};

export const Deposit: Story = {
  args: {
    initialAmount: 1000,
    initialDescription: "Paycheck",
  },
};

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

/** An expense spent from a budget, which it can change or drop. */
export const SpentFromBudget: Story = {
  args: { budgets, initialBudgetId: "fuel" },
};

/** A deposit for one goal, which it can change, or put back to all goals. */
export const DepositForAGoal: Story = {
  args: {
    initialAmount: 500,
    initialDescription: "",
    defaultDescription: "Deposit",
    goals: [
      { id: "italy", name: "Italy", kind: "goal" },
      { id: "bike", name: "Bike", kind: "goal" },
    ],
    initialGoalId: "italy",
  },
};

export const DepositForAGoalLocked: Story = {
  args: {
    initialDate: "2026-03-10",
    initialAmount: 500,
    initialDescription: "Bonus",
    goals: [
      { id: "italy", name: "Italy", kind: "goal" },
      { id: "bike", name: "Bike", kind: "goal" },
    ],
    initialGoalId: "italy",
    earmarksFrozenThrough: "2026-03-15",
  },
};

/** A deposit marked one-off (#849), which it can unmark. */
export const OneOffDeposit: Story = {
  args: {
    initialAmount: 2000,
    initialDescription: "Year-end bonus",
    defaultDescription: "Deposit",
    offersOneOff: true,
    initialOneOff: true,
  },
};

/** A plain deposit, which can be marked one-off. */
export const DepositOfferingOneOff: Story = {
  args: {
    initialAmount: 1000,
    initialDescription: "Paycheck",
    defaultDescription: "Deposit",
    offersOneOff: true,
  },
};
