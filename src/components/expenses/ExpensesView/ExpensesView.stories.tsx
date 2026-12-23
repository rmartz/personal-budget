import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ExpensesView } from "@/components/expenses/ExpensesView";

const meta: Meta<typeof ExpensesView> = {
  component: ExpensesView,
  title: "Expenses/ExpensesView",
  args: {
    accounts: [],
    cards: [{ id: "rewards", name: "Rewards Card" }],
    expenses: [],
    onAddExpense: () => undefined,
    onDeleteExpense: () => undefined,
    onEditExpense: () => undefined,
  },
};

export default meta;
type Story = StoryObj<typeof ExpensesView>;

export const Empty: Story = {};

export const Loading: Story = { args: { isLoading: true } };

export const LoadError: Story = { args: { hasError: true } };

export const Populated: Story = {
  args: {
    expenses: [
      {
        id: "1",
        name: "Electric bill",
        typicalAmount: 120,
      },
      {
        cardId: "rewards",
        id: "2",
        name: "Streaming",
        typicalAmount: 15,
      },
    ],
  },
};
