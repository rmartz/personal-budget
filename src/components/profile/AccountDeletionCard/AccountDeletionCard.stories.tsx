import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { AccountDeletionCard } from "@/components/profile/AccountDeletionCard";

const meta: Meta<typeof AccountDeletionCard> = {
  args: {
    onDelete: () => Promise.resolve("deleted"),
    onExport: () => Promise.resolve("personal-budget-export.json"),
    onReauthenticate: () => Promise.resolve(),
    onSignInAgain: () => undefined,
    reauthMethod: "password",
  },
  component: AccountDeletionCard,
  title: "Profile/AccountDeletionCard",
};

export default meta;
type Story = StoryObj<typeof AccountDeletionCard>;

export const Default: Story = {};
