import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { BudgetListItemView } from "@/components/budgets/BudgetListItem";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

const budget: FundedBudget = {
  id: "eating-out",
  ledgerId: "ledger-1",
  name: "Eating Out",
  targetAmount: 300,
  priority: 1,
  kind: "multi",
  refills: true,
  createdAt: "2026-01-01",
  closedPeriods: [],
  purchases: [],
  fundedAmount: 500,
  owedAmount: 0,
};

const meta = {
  title: "Budgets/BudgetListItem",
  component: BudgetListItemView,
  decorators: [
    (Story) => (
      <table className="@container w-full">
        <tbody>
          <Story />
        </tbody>
      </table>
    ),
  ],
  args: {
    budget,
    spentAmount: 318,
    prevId: undefined,
    nextId: "trip",
    deleteDialogOpen: false,
    editDialogOpen: false,
    onDeleteDialogOpenChange: fn(),
    onEditDialogOpenChange: fn(),
    onDeleteConfirm: fn(),
    onEdit: fn(() => Promise.resolve()),
    onReorder: fn(),
  },
} satisfies Meta<typeof BudgetListItemView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PartlySpent: Story = {};

export const Full: Story = { args: { spentAmount: 200 } };

export const SpentAhead: Story = {
  args: {
    budget: { ...budget, fundedAmount: 300, owedAmount: 25 },
    spentAmount: 325,
  },
};
