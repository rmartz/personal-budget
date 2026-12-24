import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { PrimaryAccountLine } from "@/components/accounts/PrimaryAccountLine";

const meta: Meta<typeof PrimaryAccountLine> = {
  title: "Accounts/PrimaryAccountLine",
  component: PrimaryAccountLine,
  args: {
    accountId: "pursue",
    accountName: "Pursue Checking",
    onChange: fn(),
    onPrimaryAccountChange: fn(() => Promise.resolve()),
  },
};

export default meta;

type Story = StoryObj<typeof PrimaryAccountLine>;

/** Reconcile picked it this month, so it can be pinned. */
export const Dynamic: Story = { args: { inferred: true } };

/** The user pinned it, so it can be unpinned. */
export const Pinned: Story = { args: { inferred: false } };

/** Pinning failed to save. */
export const SaveFailed: Story = {
  args: {
    inferred: true,
    onPrimaryAccountChange: () => Promise.reject(new Error("offline")),
  },
};
