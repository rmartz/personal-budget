import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconcileInvestmentInputsView } from "@/components/reconcile/ReconcileInvestmentInputsView";

const meta: Meta<typeof ReconcileInvestmentInputsView> = {
  title: "Reconcile/ReconcileInvestmentInputsView",
  component: ReconcileInvestmentInputsView,
};

export default meta;

type Story = StoryObj<typeof ReconcileInvestmentInputsView>;

export const WithHoldings: Story = {
  args: {
    holdingBalances: { bonds: 4000 },
    holdings: [
      {
        id: "stocks",
        name: "Total market",
        targetPercent: 60,
      },
      { id: "bonds", name: "Bonds", targetPercent: 40 },
    ],
    onHoldingBalanceChange: () => undefined,
  },
};

/**
 * Total market has no balance entered, so it counts at its estimate: its last
 * value plus the trades since, marked "est." (#1080).
 */
export const EstimatedHolding: Story = {
  args: {
    ...WithHoldings.args,
    holdingEstimates: {
      bonds: { amount: 3950, since: "2026-11-28" },
      stocks: { amount: 7200, since: "2026-11-28" },
    },
  },
};

export const NoHoldings: Story = {
  args: { ...WithHoldings.args, holdings: [] },
};

export const UnreadableHoldings: Story = {
  args: { ...WithHoldings.args, hasUnreadableHolding: true, holdings: [] },
};
