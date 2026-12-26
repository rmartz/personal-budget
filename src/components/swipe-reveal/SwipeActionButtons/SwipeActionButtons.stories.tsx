import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { SwipeActionButtons } from "@/components/swipe-reveal/SwipeActionButtons";

const meta: Meta<typeof SwipeActionButtons> = {
  component: SwipeActionButtons,
  title: "Shared/SwipeActionButtons",
  decorators: [
    (Story) => (
      <div className="flex h-14 w-fit">
        <Story />
      </div>
    ),
  ],
  args: { onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof SwipeActionButtons>;

export const EditAndDelete: Story = {
  args: {
    actions: [
      { label: "Edit", onSelect: () => undefined },
      { label: "Delete", onSelect: () => undefined, tone: "destructive" },
    ],
  },
};

export const DeleteOnly: Story = {
  args: {
    actions: [
      { label: "Delete", onSelect: () => undefined, tone: "destructive" },
    ],
  },
};
