import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { MonthlyTargetLine } from "@/components/ledger-detail/MonthlyTargetLine";

const meta: Meta<typeof MonthlyTargetLine> = {
  component: MonthlyTargetLine,
  title: "Ledger Detail/MonthlyTargetLine",
};

export default meta;

type Story = StoryObj<typeof MonthlyTargetLine>;

export const Bills: Story = {
  args: {
    kind: "bills",
    target: {
      nextMonth: { amount: 2340, month: "2027-01" },
      thisMonth: { amount: 2310, month: "2026-12" },
    },
  },
};

export const Budgets: Story = {
  args: {
    kind: "budgets",
    target: {
      nextMonth: { amount: 640, month: "2027-01" },
      thisMonth: { amount: 640, month: "2026-12" },
    },
  },
};
