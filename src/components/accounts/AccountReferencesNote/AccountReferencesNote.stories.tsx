import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { AccountReferencesNote } from "@/components/accounts/AccountReferencesNote";

const meta: Meta<typeof AccountReferencesNote> = {
  args: {
    references: {
      bills: ["Rent", "Electric"],
      cards: ["Rewards Card"],
      reserveCards: [],
    },
  },
  component: AccountReferencesNote,
  title: "Accounts/AccountReferencesNote",
};

export default meta;
type Story = StoryObj<typeof AccountReferencesNote>;

export const Everyday: Story = {};

export const Savings: Story = {
  args: {
    references: { bills: [], cards: [], reserveCards: ["Rewards Card"] },
  },
};

export const NotLoaded: Story = { args: { references: undefined } };
