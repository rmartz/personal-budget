import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { AdvancedSection } from "@/components/advanced-section/AdvancedSection/AdvancedSection";

const meta: Meta<typeof AdvancedSection> = {
  component: AdvancedSection,
  title: "Forms/AdvancedSection",
  args: {
    hasValue: false,
    hasError: false,
    children: <p className="text-sm">Cash cap and starting balances</p>,
  },
};

export default meta;
type Story = StoryObj<typeof AdvancedSection>;

export const Collapsed: Story = {};

/** Collapsed over its values, which it says. */
export const CollapsedWithSummary: Story = {
  args: { summary: "Due Feb 1 · Paid from Thrift Checking" },
};

/** With what to know before saving them, too. */
export const CollapsedWithSummaryNote: Story = {
  args: {
    summary: "Due Feb 1",
    summaryNote:
      "Your Accounts and cards haven't loaded. Wait or refresh the page before saving.",
  },
};

export const OpenWithContent: Story = { args: { hasValue: true } };

export const OpenWithError: Story = { args: { hasError: true } };
