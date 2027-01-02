import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LegalLinks } from "@/components/legal/LegalLinks/LegalLinks";

const meta: Meta<typeof LegalLinks> = {
  component: LegalLinks,
  title: "Legal/LegalLinks",
};

export default meta;
type Story = StoryObj<typeof LegalLinks>;

export const Default: Story = {};
