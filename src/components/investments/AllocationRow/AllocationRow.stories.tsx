import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { AllocationRow } from "@/components/investments/AllocationRow";
import { makeInvestmentAccount } from "@/lib/reconciliation/fixtures";

const meta: Meta<typeof AllocationRow> = {
  component: AllocationRow,
  title: "Investments/AllocationRow",
  args: {
    account: makeInvestmentAccount({ name: "Bonds", targetPercent: 40 }),
    canUpdateValue: true,
    onDelete: () => undefined,
    onEdit: () => undefined,
    onUpdateValue: () => undefined,
    // Storybook has a mouse, so the buttons show here; on a touch screen a
    // left swipe reveals Edit and Delete instead (see SwipeReveal).
    swipe: { onOpenChange: () => undefined, open: false },
    targetShare: 40,
  },
};

export default meta;
type Story = StoryObj<typeof AllocationRow>;

export const TargetOnly: Story = {
  args: { month: undefined, share: undefined },
};

export const ComparedWithTarget: Story = {
  args: {
    compareWithTarget: true,
    month: "November 2026",
    share: { deviation: -7.5, percent: 32.5 },
  },
};

export const ShareOnly: Story = {
  args: { month: "November 2026", share: { deviation: -7.5, percent: 32.5 } },
};

/** This month's value is recorded, so the row offers Update value. */
export const ValueRecorded: Story = {
  args: { isValueRecorded: true, month: undefined, share: undefined },
};

export const NoBalanceThatMonth: Story = {
  args: { month: "November 2026", share: undefined },
};

/** Targets total 120%, so this 40% target counts as a third. */
export const ScaledTarget: Story = {
  args: {
    compareWithTarget: true,
    month: "November 2026",
    share: { deviation: -0.8, percent: 32.5 },
    targetShare: 100 / 3,
  },
};
