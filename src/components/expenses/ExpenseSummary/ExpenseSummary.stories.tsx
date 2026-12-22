import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ExpenseSummary } from "@/components/expenses/ExpenseSummary";

const meta: Meta<typeof ExpenseSummary> = {
  component: ExpenseSummary,
  title: "Expenses/ExpenseSummary",
  args: {
    cards: [{ id: "rewards", name: "Rewards Card" }],
    expense: {
      id: "electric",
      name: "Electric Bill",
      typicalAmount: 120,
    },
  },
};

export default meta;
type Story = StoryObj<typeof ExpenseSummary>;

export const ShortTerm: Story = {};

export const ChargedToACard: Story = {
  args: {
    expense: {
      cardId: "rewards",
      id: "gym",
      name: "Gym Membership",
      typicalAmount: 40,
    },
  },
};
