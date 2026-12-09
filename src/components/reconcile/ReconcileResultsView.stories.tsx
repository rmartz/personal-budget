import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

import { ReconcileResultsView } from "./ReconcileResultsView";

const meta: Meta<typeof ReconcileResultsView> = {
  title: "Reconcile/ReconcileResultsView",
  component: ReconcileResultsView,
};

export default meta;

type Story = StoryObj<typeof ReconcileResultsView>;

const holdings = [
  { currentPercent: 70, id: "stocks", name: "Total market", targetPercent: 60 },
  { currentPercent: 30, id: "bonds", name: "Bonds", targetPercent: 40 },
];

export const Buy: Story = {
  args: {
    holdings,
    posture: Posture.Balanced,
    result: {
      cashBalances: { longTerm: 5000, reserve: 1000, shortTerm: 3000 },
      grossInvestmentTarget: 400,
      holdingAllocations: [
        { accountId: "stocks", allocatedAmount: 0 },
        { accountId: "bonds", allocatedAmount: 230 },
      ],
      investmentMargin: 120,
      ledgerCash: 250,
      recommendedInvestment: 230,
      tierTargets: { longTerm: 4170, reserve: 2000, shortTerm: 2600 },
      tierTransfers: [
        {
          amount: 400,
          from: ReconciliationAccountTier.ShortTerm,
          to: ReconciliationAccountTier.Reserve,
        },
        {
          amount: 600,
          from: ReconciliationAccountTier.LongTerm,
          to: ReconciliationAccountTier.Reserve,
        },
      ],
      unallocatedCash: 3920,
    },
  },
};

export const Sell: Story = {
  args: {
    holdings,
    posture: Posture.Conservative,
    result: {
      cashBalances: { longTerm: 1000, reserve: 2000, shortTerm: 2600 },
      grossInvestmentTarget: -300,
      holdingAllocations: [],
      investmentMargin: -50,
      ledgerCash: 0,
      recommendedInvestment: -300,
      tierTargets: { longTerm: 1300, reserve: 2000, shortTerm: 2600 },
      tierTransfers: [],
      unallocatedCash: 1300,
    },
  },
};
