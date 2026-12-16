import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconcileSaveStatusView } from "@/components/reconcile/ReconcileSaveStatusView";

const meta: Meta<typeof ReconcileSaveStatusView> = {
  component: ReconcileSaveStatusView,
  title: "Reconcile/ReconcileSaveStatusView",
};

export default meta;
type Story = StoryObj<typeof ReconcileSaveStatusView>;

const updatedAt = new Date("2026-12-10T18:00:00.000Z");

export const NothingEntered: Story = {
  args: { onRetry: () => undefined, status: "idle" },
};

export const Saving: Story = {
  args: { onRetry: () => undefined, status: "saving", updatedAt },
};

export const Saved: Story = {
  args: { onRetry: () => undefined, status: "saved", updatedAt },
};

export const Failed: Story = {
  args: { onRetry: () => undefined, status: "failed", updatedAt },
};
