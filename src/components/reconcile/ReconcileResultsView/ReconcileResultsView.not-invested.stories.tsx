import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { Buy } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.stories";
import { Posture } from "@/lib/firebase/schema/investments";
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";
import { recommendTrade } from "@/lib/reconciliation/posture-recommendation";

/** Holdings worth less than the Ledgers count as invested (#1368). */
const meta: Meta<typeof ReconcileResultsView> = {
  title: "Reconcile/ReconcileResultsView/Ledger money not invested",
  component: ReconcileResultsView,
};

export default meta;

type Story = StoryObj<typeof ReconcileResultsView>;

/** Holdings $1,000 below what the Ledgers have invested, under Balanced. */
const marketDrop = {
  alreadyInvestedThisMonth: 0,
  invested: 5000,
  margin: -1000,
  posture: Posture.Balanced,
};
const behind = recommendTrade({
  ...marketDrop,
  freeCash: 9180,
  ledgerTarget: 0,
});
const smallerSale = recommendTrade({
  ...marketDrop,
  freeCash: -500,
  ledgerTarget: -1500,
});

/** After a market drop, $1,000 the Ledgers count as invested is in cash. */
export const NotInvested: Story = {
  args: {
    ...Buy.args,
    result: makeReconciliationResult({
      cashBalances: { longTerm: 11680, reserve: 3000, shortTerm: 1500 },
      grossInvestmentTarget: 0,
      holdingAllocations: [],
      holdingsTotal: 5000,
      investmentMargin: -1000,
      recommendedInvestment: behind.amount,
      trade: behind,
      unallocatedCash: 8180,
    }),
  },
};

/** The same, with deposits scheduled for the Ledgers too. */
export const NotInvestedAndScheduled: Story = {
  args: {
    ...NotInvested.args,
    result: makeReconciliationResult({
      ...NotInvested.args?.result,
      scheduledDeposits: { amount: 1500, notCovered: 0 },
      unallocatedCash: 6680,
    }),
  },
};

/** $1,000 of a $1,500 sale is already in cash, and no cash covers the rest. */
export const SaleAlreadyInCash: Story = {
  args: {
    ...Buy.args,
    result: makeReconciliationResult({
      cashBalances: { longTerm: 2500, reserve: 3000, shortTerm: 2000 },
      grossInvestmentTarget: -1500,
      holdingAllocations: [],
      holdingSales: [{ accountId: "holding-a", allocatedAmount: 500 }],
      holdingsTotal: 5000,
      investmentMargin: -1000,
      ledgerCash: 3000,
      recommendedInvestment: smallerSale.amount,
      tierTargets: { longTerm: 3000, reserve: 3200, shortTerm: 1800 },
      tierTransfers: [],
      trade: smallerSale,
      unallocatedCash: 0,
    }),
  },
};
