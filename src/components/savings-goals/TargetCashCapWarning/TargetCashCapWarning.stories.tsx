import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { TargetCashCapWarning } from "@/components/savings-goals/TargetCashCapWarning";

const meta: Meta<typeof TargetCashCapWarning> = {
  component: TargetCashCapWarning,
  title: "Savings Goals/TargetCashCapWarning",
  args: {
    id: "target-warning",
    ledger: { cashCap: 1000, name: "Vacation" },
    targetAmount: "1500",
  },
};

export default meta;
type Story = StoryObj<typeof TargetCashCapWarning>;

/** A target above the cash cap: the warning shows. */
export const AboveCashCap: Story = {};

/** A target at the cash cap: nothing shows. */
export const AtCashCap: Story = { args: { targetAmount: "1000" } };
