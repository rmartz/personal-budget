import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { TermsOfService } from "@/components/legal/TermsOfService/TermsOfService";

const meta: Meta<typeof TermsOfService> = {
  component: TermsOfService,
  title: "Legal/TermsOfService",
};

export default meta;
type Story = StoryObj<typeof TermsOfService>;

export const Default: Story = {};
