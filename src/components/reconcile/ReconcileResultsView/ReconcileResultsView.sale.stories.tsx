import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { Posture } from "@/lib/firebase/schema/investments";
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";
import { recommendTrade } from "@/lib/reconciliation/posture-recommendation";

/** A sale split by holding (#1193), each part settling into its account. */
const meta: Meta<typeof ReconcileResultsView> = {
  title: "Reconcile/ReconcileResultsView/Sale by holding",
  component: ReconcileResultsView,
};

export default meta;

type Story = StoryObj<typeof ReconcileResultsView>;

/**
 * $600 to sell: $480 of Bonds into Money Market and $120 of US Stocks into
 * Thrift Checking.
 */
export const SplitSale: Story = {
  args: {
    accounts: [
      { id: "checking", name: "Pursue Checking" },
      { id: "mm", name: "Money Market" },
      { id: "thrift", name: "Thrift Checking" },
    ],
    holdings: [
      { id: "bonds", name: "Bonds" },
      { id: "stocks", name: "US Stocks" },
    ],
    posture: Posture.Balanced,
    result: makeReconciliationResult({
      accountTransfers: [],
      holdingAllocations: [],
      holdingSales: [
        { accountId: "bonds", allocatedAmount: 480 },
        { accountId: "stocks", allocatedAmount: 120 },
      ],
      primaryAccountId: "checking",
      recommendedInvestment: -600,
      tierTransfers: [],
      tradeAccountId: "mm",
      tradeSettlements: [
        { accountId: "mm", amount: -480 },
        { accountId: "thrift", amount: -120 },
      ],
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("list", {
        name: RECONCILE_RESULTS_VIEW_COPY.salesHeading,
      }),
    ).toBeVisible();
  },
};

// $7,000 short before any trade, with $5,000 of holdings to sell.
const sellEverything = recommendTrade({
  alreadyInvestedThisMonth: 0,
  freeCash: -7000,
  invested: 5000,
  ledgerTarget: 450,
  margin: 0,
  posture: Posture.Balanced,
});

/** A shortfall larger than the holdings sells every one, and says why (#1213). */
export const SellsEveryHolding: Story = {
  args: {
    holdings: [
      { id: "bonds", name: "Bonds" },
      { id: "stocks", name: "US Stocks" },
    ],
    posture: Posture.Balanced,
    result: makeReconciliationResult({
      cashGap: 2000,
      holdingAllocations: [],
      holdingSales: [
        { accountId: "bonds", allocatedAmount: 2000 },
        { accountId: "stocks", allocatedAmount: 3000 },
      ],
      recommendedInvestment: sellEverything.amount,
      tierTransfers: [],
      trade: sellEverything,
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(
        RECONCILE_RESULTS_VIEW_COPY.sellsEveryHolding({
          amount: "$7,000.00",
          stillShort: "$2,000.00",
        }),
      ),
    ).toBeVisible();
  },
};
