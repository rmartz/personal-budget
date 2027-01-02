import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { PrivacyPolicy } from "@/components/legal/PrivacyPolicy/PrivacyPolicy";

const meta: Meta<typeof PrivacyPolicy> = {
  component: PrivacyPolicy,
  title: "Legal/PrivacyPolicy",
};

export default meta;
type Story = StoryObj<typeof PrivacyPolicy>;

export const Default: Story = {};
