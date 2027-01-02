import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { Buy } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.stories";
import { Posture } from "@/lib/firebase/schema/investments";
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";
import { recommendTrade } from "@/lib/reconciliation/posture-recommendation";

/** Cash covers a sale the Ledgers call for (#1432), and what follows. */
const meta: Meta<typeof ReconcileResultsView> = {
  title: "Reconcile/ReconcileResultsView/Cash before a sale",
  component: ReconcileResultsView,
};

export default meta;

type Story = StoryObj<typeof ReconcileResultsView>;

const covered = recommendTrade({
  alreadyInvestedThisMonth: 0,
  freeCash: 4700,
  invested: 1000,
  ledgerTarget: -300,
  margin: 0,
  posture: Posture.Balanced,
});
const filled = recommendTrade({
  alreadyInvestedThisMonth: 0,
  freeCash: 5000,
  invested: 1000,
  kept: 300,
  keptConfirmed: true,
  ledgerTarget: 300,
  margin: 300,
  posture: Posture.Balanced,
});

const unsure = recommendTrade({
  alreadyInvestedThisMonth: 0,
  freeCash: 5000,
  invested: 1000,
  kept: 300,
  ledgerTarget: 300,
  margin: 300,
  posture: Posture.Balanced,
});

const keeps = recommendTrade({
  alreadyInvestedThisMonth: 0,
  freeCash: 4700,
  invested: 1000,
  kept: 300,
  ledgerTarget: 0,
  margin: 300,
  posture: Posture.Conservative,
});

const short = recommendTrade({
  alreadyInvestedThisMonth: 0,
  freeCash: -250,
  invested: 1000,
  kept: 300,
  keptConfirmed: true,
  ledgerTarget: 300,
  margin: 300,
  posture: Posture.Conservative,
});

/** An $800 Rent takes $500 of Ledger cash, and unallocated cash covers $300. */
export const SaleCovered: Story = {
  args: {
    ...Buy.args,
    result: makeReconciliationResult({
      cashBalances: { longTerm: 4700, reserve: 0, shortTerm: 800 },
      grossInvestmentTarget: -300,
      holdingAllocations: [],
      holdingsTotal: 1000,
      investmentMargin: 0,
      ledgerCash: 0,
      recommendedInvestment: covered.amount,
      tierTargets: { longTerm: 4700, reserve: 0, shortTerm: 800 },
      tierTransfers: [],
      trade: covered,
      unallocatedCash: 4700,
    }),
  },
};

/** The next month's deposit: what wasn't sold fills the Ledger's $300 buy. */
export const BuyAlreadyHeld: Story = {
  args: {
    ...Buy.args,
    result: makeReconciliationResult({
      cashBalances: { longTerm: 5500, reserve: 0, shortTerm: 0 },
      grossInvestmentTarget: 300,
      holdingAllocations: [],
      holdingsTotal: 1000,
      investmentMargin: 300,
      ledgerCash: 500,
      recommendedInvestment: filled.amount,
      tierTargets: { longTerm: 5500, reserve: 0, shortTerm: 0 },
      tierTransfers: [],
      trade: filled,
      unallocatedCash: 5000,
    }),
  },
};

/** The same deposit before the Holding's balance is entered: it still buys. */
export const BuyMayBeHeld: Story = {
  args: {
    ...Buy.args,
    result: makeReconciliationResult({
      cashBalances: { longTerm: 5500, reserve: 0, shortTerm: 0 },
      grossInvestmentTarget: 300,
      holdingAllocations: [],
      holdingsTotal: 1000,
      investmentMargin: 300,
      ledgerCash: 500,
      recommendedInvestment: unsure.amount,
      tierTargets: { longTerm: 5200, reserve: 0, shortTerm: 0 },
      tierTransfers: [],
      trade: unsure,
      unallocatedCash: 4700,
    }),
  },
};

/** The same in a closed month, whose balances can no longer be entered. */
export const BuyMayHaveBeenHeld: Story = {
  args: { ...BuyMayBeHeld.args, isClosed: true },
};

/** A month later under Conservative: the $300 isn't a gain, so it stays. */
export const ConservativeKeeps: Story = {
  args: {
    ...Buy.args,
    posture: Posture.Conservative,
    result: makeReconciliationResult({
      cashBalances: { longTerm: 4700, reserve: 0, shortTerm: 0 },
      grossInvestmentTarget: 0,
      holdingAllocations: [],
      holdingsTotal: 1000,
      investmentMargin: 300,
      ledgerCash: 0,
      recommendedInvestment: keeps.amount,
      tierTargets: { longTerm: 4700, reserve: 0, shortTerm: 0 },
      tierTransfers: [],
      trade: keeps,
      unallocatedCash: 4700,
    }),
  },
};

/**
 * Cash is $250 short, so no note says that the Ledger's $300 buy is already
 * held. The worked figures still list it.
 */
export const ShortfallSells: Story = {
  args: {
    ...Buy.args,
    posture: Posture.Conservative,
    result: makeReconciliationResult({
      cashBalances: { longTerm: 0, reserve: 0, shortTerm: 550 },
      cashGap: 250,
      grossInvestmentTarget: 300,
      holdingAllocations: [],
      holdingSales: [{ accountId: "stocks", allocatedAmount: 250 }],
      holdingsTotal: 1000,
      investmentMargin: 300,
      ledgerCash: 0,
      recommendedInvestment: short.amount,
      tierTargets: { longTerm: 0, reserve: 0, shortTerm: 800 },
      tierTransfers: [],
      trade: short,
      unallocatedCash: 0,
    }),
  },
};
