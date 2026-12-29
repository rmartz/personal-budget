import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LinkedText } from "@/components/linked-text/LinkedText/LinkedText";

const meta: Meta<typeof LinkedText> = {
  component: LinkedText,
  title: "Shared/LinkedText",
};

export default meta;
type Story = StoryObj<typeof LinkedText>;

export const Plain: Story = { args: { text: "A sentence with no links." } };

export const WithLinks: Story = {
  args: {
    text: [
      { text: "Read the " },
      { href: "/terms", text: "Terms of Service" },
      { text: " before you start." },
    ],
  },
};
