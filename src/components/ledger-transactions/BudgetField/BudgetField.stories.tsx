import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { BudgetField } from "@/components/ledger-transactions/BudgetField";

const budgets = [
  { id: "eating-out", name: "Eating Out", createdAt: "2026-01-01" },
  { id: "clothes", name: "Clothes", createdAt: "2026-03-15" },
];

const meta = {
  title: "Ledger Transactions/BudgetField",
  component: BudgetField,
  args: { budgets, value: "", date: "2026-03-20", onChange: fn() },
} satisfies Meta<typeof BudgetField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NoBudget: Story = {};

export const Picked: Story = { args: { value: "eating-out" } };

export const DatedBeforeTheBudget: Story = {
  args: { value: "clothes", date: "2026-03-01" },
};
