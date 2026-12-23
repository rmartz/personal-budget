import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { AccountReferencesNote } from "@/components/accounts/AccountReferencesNote";

const meta: Meta<typeof AccountReferencesNote> = {
  args: {
    change: "delete",
    references: { cards: ["Rewards Card"], expenses: ["Rent", "Electric"] },
  },
  component: AccountReferencesNote,
  title: "Accounts/AccountReferencesNote",
};

export default meta;
type Story = StoryObj<typeof AccountReferencesNote>;

export const Delete: Story = {};

export const TierChange: Story = {
  args: { change: "tierChange", references: { cards: [], expenses: ["Rent"] } },
};

export const NotLoaded: Story = { args: { references: undefined } };
