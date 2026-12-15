import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { InfoTooltip } from "./info-tooltip";

const meta: Meta<typeof InfoTooltip> = {
  title: "UI/InfoTooltip",
  component: InfoTooltip,
  args: {
    children: "(+$1,500.00)",
    label: "Change this month",
  },
  decorators: [
    (Story) => (
      <p className="p-12 font-mono text-sm text-muted-foreground">
        $3,300.00 <Story />
      </p>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof InfoTooltip>;

export const Closed: Story = {};

export const OpenOnFocus: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector("button")?.focus();
  },
};
