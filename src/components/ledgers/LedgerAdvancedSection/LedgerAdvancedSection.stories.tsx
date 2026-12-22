import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LedgerAdvancedSection } from "@/components/ledgers/LedgerAdvancedSection/LedgerAdvancedSection";

const meta: Meta<typeof LedgerAdvancedSection> = {
  component: LedgerAdvancedSection,
  title: "Ledgers/LedgerAdvancedSection",
  args: {
    hasContent: false,
    children: <p className="text-sm">Cash cap and starting balances</p>,
  },
};

export default meta;
type Story = StoryObj<typeof LedgerAdvancedSection>;

export const Collapsed: Story = {};

export const OpenWithContent: Story = { args: { hasContent: true } };
