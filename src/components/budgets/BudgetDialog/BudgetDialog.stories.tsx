import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { BudgetDialog } from "@/components/budgets/BudgetDialog";

const meta = {
  title: "Budgets/BudgetDialog",
  component: BudgetDialog,
  args: {
    open: true,
    onOpenChange: fn(),
    onSubmit: fn(() => Promise.resolve()),
  },
} satisfies Meta<typeof BudgetDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const New: Story = {};

export const Edit: Story = {
  args: {
    budget: { monthlyAmount: 60, name: "Eating Out", targetAmount: 300 },
  },
};

/** A budget saved before allowances: the form asks for its monthly amount. */
export const EditWithoutMonthlyAmount: Story = {
  args: { budget: { name: "Eating Out", targetAmount: 300 } },
};
