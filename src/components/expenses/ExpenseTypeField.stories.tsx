import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconciliationExpenseType } from "@/lib/firebase/schema/reconciliation-expenses";

import { ExpenseTypeField } from "./ExpenseTypeField";

const meta: Meta<typeof ExpenseTypeField> = {
  component: ExpenseTypeField,
  title: "Expenses/ExpenseTypeField",
  args: { onTypeChange: () => undefined },
};

export default meta;
type Story = StoryObj<typeof ExpenseTypeField>;

export const DueThisMonth: Story = {
  args: { type: ReconciliationExpenseType.StatementBalance },
};

export const DueNextMonth: Story = {
  args: { type: ReconciliationExpenseType.RunningBalance },
};
