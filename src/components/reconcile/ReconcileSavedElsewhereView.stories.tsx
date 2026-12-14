import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconcileSavedElsewhereView } from "./ReconcileSavedElsewhereView";

const meta: Meta<typeof ReconcileSavedElsewhereView> = {
  title: "Reconcile/ReconcileSavedElsewhereView",
  component: ReconcileSavedElsewhereView,
  args: { onKeepEntries: () => undefined, onUseSaved: () => undefined },
};

export default meta;

type Story = StoryObj<typeof ReconcileSavedElsewhereView>;

export const WithSaveTime: Story = {
  args: { savedAt: "Nov 30, 2026, 6:00 PM" },
};

export const WithoutSaveTime: Story = {};
