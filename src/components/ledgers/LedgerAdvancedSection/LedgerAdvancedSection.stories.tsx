import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LedgerAdvancedSection } from "@/components/ledgers/LedgerAdvancedSection/LedgerAdvancedSection";

const meta: Meta<typeof LedgerAdvancedSection> = {
  component: LedgerAdvancedSection,
  title: "Ledgers/LedgerAdvancedSection",
  args: {
    hasValue: false,
    hasError: false,
    children: <p className="text-sm">Cash cap and starting balances</p>,
  },
};

export default meta;
type Story = StoryObj<typeof LedgerAdvancedSection>;

export const Collapsed: Story = {};

export const OpenWithContent: Story = { args: { hasValue: true } };

export const OpenWithError: Story = { args: { hasError: true } };
