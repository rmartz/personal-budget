import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { DepositsNeededLine } from "@/components/ledger-detail/DepositsNeededLine";

const meta: Meta<typeof DepositsNeededLine> = {
  component: DepositsNeededLine,
  title: "Ledger Detail/DepositsNeededLine",
};

export default meta;

type Story = StoryObj<typeof DepositsNeededLine>;

export const Bills: Story = {
  args: {
    kind: "bills",
    need: {
      nextMonth: { amount: 2340, month: "2027-01" },
      thisMonth: { amount: 2310, month: "2026-12" },
    },
  },
};

export const Budgets: Story = {
  args: {
    kind: "budgets",
    need: {
      nextMonth: { amount: 640, month: "2027-01" },
      thisMonth: { amount: 640, month: "2026-12" },
    },
  },
};

/** This month's deposits have already collected next month's too. */
export const NextMonthCollected: Story = {
  args: {
    kind: "bills",
    need: {
      nextMonth: { amount: 0, month: "2027-01" },
      thisMonth: { amount: 2310, month: "2026-12" },
    },
  },
};
