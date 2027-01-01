import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { RecommendationCard } from "@/components/investments/RecommendationCard";
import { Posture } from "@/lib/firebase/schema/investments";
import { makeTradeBreakdown } from "@/lib/reconciliation/fixtures";

const meta: Meta<typeof RecommendationCard> = {
  component: RecommendationCard,
  title: "Investments/RecommendationCard",
};

export default meta;
type Story = StoryObj<typeof RecommendationCard>;

export const Buy: Story = {
  args: {
    buysTotal: 450,
    recommendedAmount: 330,
    sellsTotal: 120,
    trade: makeTradeBreakdown({ ledgerTarget: 330, margin: 0 }),
  },
};

export const Sell: Story = {
  args: {
    buysTotal: 0,
    recommendedAmount: -240,
    sellsTotal: 240,
    trade: makeTradeBreakdown({
      ahead: 240,
      amount: -240,
      ledgerTarget: -240,
      margin: 0,
      rule: "balancedSale",
    }),
  },
};

export const Hold: Story = {
  args: {
    buysTotal: 0,
    recommendedAmount: 0,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      amount: 0,
      ledgerTarget: 0,
      margin: 0,
      rule: "balancedNone",
    }),
  },
};

/** Balanced: the ledgers ask for a buy, but investments are further ahead. */
export const BalancedAheadHold: Story = {
  args: {
    buysTotal: 600,
    recommendedAmount: 0,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      ahead: 150,
      amount: 0,
      ledgerTarget: 600,
      margin: 750,
    }),
  },
};

export const BalancedSaleLessBehind: Story = {
  args: {
    buysTotal: 0,
    recommendedAmount: -200,
    sellsTotal: 300,
    trade: makeTradeBreakdown({
      ahead: 200,
      amount: -200,
      ledgerTarget: -300,
      margin: -100,
      rule: "balancedSale",
    }),
  },
};

export const AggressiveBuy: Story = {
  args: {
    buysTotal: 500,
    recommendedAmount: 300,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      alreadyInvestedThisMonth: 200,
      amount: 300,
      ledgerTarget: 500,
      margin: 400,
      posture: Posture.Aggressive,
      rule: "aggressiveBuy",
    }),
  },
};

export const AggressiveCashSale: Story = {
  args: {
    buysTotal: 0,
    recommendedAmount: -200,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      ahead: 400,
      amount: -200,
      cashGap: 200,
      ledgerTarget: 0,
      margin: 400,
      posture: Posture.Aggressive,
      rule: "aggressiveSale",
    }),
  },
};

export const AggressiveHold: Story = {
  args: {
    buysTotal: 0,
    recommendedAmount: 0,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      ahead: 400,
      amount: 0,
      ledgerTarget: 0,
      margin: 400,
      posture: Posture.Aggressive,
      rule: "aggressiveSale",
    }),
  },
};

export const ConservativeBuy: Story = {
  args: {
    buysTotal: 500,
    recommendedAmount: 300,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      amount: 300,
      ledgerTarget: 500,
      margin: 200,
      posture: Posture.Conservative,
      rule: "conservativeBuy",
    }),
  },
};

export const ConservativeSellsGain: Story = {
  args: {
    buysTotal: 150,
    recommendedAmount: -250,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      ahead: 250,
      amount: -250,
      ledgerTarget: 150,
      margin: 400,
      posture: Posture.Conservative,
      rule: "conservativeBuy",
    }),
  },
};

export const ConservativeSellsAhead: Story = {
  args: {
    buysTotal: 0,
    recommendedAmount: -400,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      ahead: 400,
      amount: -400,
      ledgerTarget: 0,
      margin: 400,
      posture: Posture.Conservative,
      rule: "conservativeSale",
    }),
  },
};

export const ConservativeHold: Story = {
  args: {
    buysTotal: 0,
    recommendedAmount: 0,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      amount: 0,
      ledgerTarget: 0,
      margin: -100,
      posture: Posture.Conservative,
      rule: "conservativeSale",
    }),
  },
};

export const NoBreakdown: Story = {
  args: { buysTotal: 450, recommendedAmount: 330, sellsTotal: 120 },
};

/** The rules since #709. Balanced makes only the ledgers' trade. */
export const BalancedLedgersOnly: Story = {
  args: {
    buysTotal: 450,
    recommendedAmount: 450,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      ahead: 120,
      amount: 450,
      behind: 0,
      freeCash: 2000,
      rule: "ledgersOnly",
    }),
  },
};

/** Aggressive buys the shortfall with the cash left over. */
export const AggressiveCatchUp: Story = {
  args: {
    buysTotal: 5976.9,
    recommendedAmount: 5976.9,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      amount: 5976.9,
      behind: 7007.23,
      freeCash: 5976.9,
      ledgerTarget: 0,
      margin: -7007.23,
      posture: Posture.Aggressive,
      rule: "aggressiveCatchUp",
    }),
  },
};

/** Conservative sells the gain after the ledgers' buy. */
export const ConservativeAhead: Story = {
  args: {
    buysTotal: 150,
    recommendedAmount: -250,
    sellsTotal: 400,
    trade: makeTradeBreakdown({
      ahead: 400,
      amount: -250,
      behind: 0,
      freeCash: 2000,
      ledgerTarget: 150,
      margin: 400,
      posture: Posture.Conservative,
      rule: "conservativeAhead",
    }),
  },
};

/** Any posture sells to cover cash that is short. */
export const CashShortfall: Story = {
  args: {
    buysTotal: 0,
    recommendedAmount: -200,
    sellsTotal: 200,
    trade: makeTradeBreakdown({
      amount: -200,
      behind: 0,
      cashGap: 200,
      freeCash: -200,
      ledgerTarget: 0,
      margin: 0,
      rule: "cashShortfall",
    }),
  },
};

/** Balanced leaves a loss alone and says how much isn't invested. */
export const BalancedBehind: Story = {
  args: {
    buysTotal: 0,
    recommendedAmount: 0,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      amount: 0,
      behind: 1000,
      freeCash: 2000,
      ledgerTarget: 0,
      margin: -1000,
      notInvested: 1000,
      rule: "ledgersOnly",
    }),
  },
};

/** Part of the sale the Ledgers call for is already in cash. */
export const SaleAlreadyInCash: Story = {
  args: {
    buysTotal: 0,
    recommendedAmount: -500,
    sellsTotal: 1500,
    trade: makeTradeBreakdown({
      amount: -500,
      behind: 0,
      freeCash: -500,
      ledgerTarget: -1500,
      margin: -1000,
      rule: "ledgersOnly",
      saleAlreadyInCash: 1000,
    }),
  },
};

/** Cash covers part of the sale the Ledgers call for. */
export const SaleCovered: Story = {
  args: {
    buysTotal: 0,
    recommendedAmount: -200,
    sellsTotal: 300,
    trade: makeTradeBreakdown({
      amount: -200,
      behind: 0,
      freeCash: -200,
      ledgerTarget: -300,
      margin: 0,
      rule: "ledgersOnly",
      saleCovered: 100,
    }),
  },
};

/** Investments kept when cash covered an earlier sale fill the whole buy. */
export const BuyAlreadyHeld: Story = {
  args: {
    buysTotal: 300,
    recommendedAmount: 0,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      amount: 0,
      behind: 0,
      buyAlreadyHeld: 300,
      freeCash: 5000,
      ledgerTarget: 300,
      margin: 300,
      rule: "ledgersOnly",
    }),
  },
};

/** The same before every Holding's balance is entered: it still buys. */
export const BuyMayBeHeld: Story = {
  args: {
    buysTotal: 300,
    recommendedAmount: 300,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      amount: 300,
      behind: 0,
      buyMayBeHeld: 300,
      freeCash: 5000,
      ledgerTarget: 300,
      margin: 300,
      rule: "ledgersOnly",
    }),
  },
};

/** Conservative keeps what it holds only because cash covered a sale. */
export const ConservativeKeeps: Story = {
  args: {
    buysTotal: 0,
    recommendedAmount: 0,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      ahead: 0,
      amount: 0,
      behind: 0,
      freeCash: 4700,
      kept: 300,
      ledgerTarget: 0,
      margin: 300,
      posture: Posture.Conservative,
      rule: "ledgersOnly",
    }),
  },
};

/** Conservative keeps the part of a gain that is scheduled for the Ledgers. */
export const ConservativeKeepsScheduled: Story = {
  args: {
    buysTotal: 0,
    recommendedAmount: 0,
    sellsTotal: 0,
    trade: makeTradeBreakdown({
      ahead: 0,
      amount: 0,
      behind: 0,
      freeCash: 1200,
      ledgerTarget: 0,
      margin: 800,
      posture: Posture.Conservative,
      rule: "ledgersOnly",
      scheduledToInvest: 800,
    }),
  },
};
