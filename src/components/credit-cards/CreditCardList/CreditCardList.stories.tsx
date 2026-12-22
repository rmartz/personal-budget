import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { CreditCardList } from "@/components/credit-cards/CreditCardList/CreditCardList";

const meta: Meta<typeof CreditCardList> = {
  title: "CreditCards/CreditCardList",
  component: CreditCardList,
  args: {
    canUpdateBalance: true,
    cards: [],
    onDeleteCard: () => undefined,
    onEditCard: () => undefined,
    onUpdateBalance: () => undefined,
  },
};

export default meta;

type Story = StoryObj<typeof CreditCardList>;

export const Empty: Story = {};

export const Loading: Story = { args: { isLoading: true } };

export const LoadError: Story = { args: { hasError: true } };

export const Populated: Story = {
  args: {
    cards: [
      { id: "rewards", name: "Rewards Card" },
      { id: "store", name: "Store card" },
    ],
    // Rewards Card has this month's balances (Update); Store card hasn't
    // (Record).
    recordedCardIds: new Set(["rewards"]),
  },
};
