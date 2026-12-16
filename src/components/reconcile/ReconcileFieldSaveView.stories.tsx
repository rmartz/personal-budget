import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconcileFieldSaveView } from "@/components/reconcile/ReconcileFieldSaveView";

const meta: Meta<typeof ReconcileFieldSaveView> = {
  component: ReconcileFieldSaveView,
  // Hold the marks still, so the "Saved" mark doesn't fade from the screenshot.
  decorators: [
    (Story) => (
      <div className="[&_*]:[animation-play-state:paused]">
        <Story />
      </div>
    ),
  ],
  title: "Reconcile/ReconcileFieldSaveView",
};

export default meta;
type Story = StoryObj<typeof ReconcileFieldSaveView>;

export const Idle: Story = {
  args: { id: "field-save" },
};

export const Saving: Story = {
  args: { id: "field-save", save: { edit: 1, state: "saving" } },
};

export const Saved: Story = {
  args: { id: "field-save", save: { edit: 1, state: "saved" } },
};

export const Failed: Story = {
  args: { id: "field-save", save: { edit: 1, state: "failed" } },
};
