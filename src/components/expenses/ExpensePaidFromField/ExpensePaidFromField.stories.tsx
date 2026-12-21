import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ExpensePaidFromField } from "@/components/expenses/ExpensePaidFromField";

const meta: Meta<typeof ExpensePaidFromField> = {
  title: "Expenses/ExpensePaidFromField",
  component: ExpensePaidFromField,
  args: {
    onAddCard: () => undefined,
    onCardIdChange: () => undefined,
  },
};

export default meta;

type Story = StoryObj<typeof ExpensePaidFromField>;

export const Cash: Story = {
  args: {
    cardId: undefined,
    cards: [
      { id: "rewards", name: "Rewards Card" },
      { id: "store", name: "Store card" },
    ],
  },
};

export const ChargedToCard: Story = {
  args: { ...Cash.args, cardId: "rewards" },
};

export const NoCardsYet: Story = {
  args: { ...Cash.args, cards: [] },
};

export const CardsNotLoaded: Story = {
  args: { ...Cash.args, cards: undefined },
};
