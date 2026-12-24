import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { DeleteAccountCard } from "@/components/profile/DeleteAccountCard";

const meta: Meta<typeof DeleteAccountCard> = {
  args: {
    onDelete: () => Promise.resolve("deleted"),
    onExport: () => Promise.resolve("personal-budget-export.json"),
    onReauthenticate: () => Promise.resolve(),
    onSignInAgain: () => undefined,
    reauthMethod: "password",
  },
  component: DeleteAccountCard,
  title: "Profile/DeleteAccountCard",
};

export default meta;
type Story = StoryObj<typeof DeleteAccountCard>;

export const Default: Story = {};
