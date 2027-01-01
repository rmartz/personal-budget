import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { RecommendationCard } from "@/components/investments/RecommendationCard";
import { Posture } from "@/lib/firebase/schema/investments";
import { makeTradeBreakdown } from "@/lib/reconciliation/fixtures";

/** Cash covers a sale the Ledgers call for (#1432), and what follows. */
const meta: Meta<typeof RecommendationCard> = {
  component: RecommendationCard,
  title: "Investments/RecommendationCard/Cash before a sale",
};

export default meta;
type Story = StoryObj<typeof RecommendationCard>;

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
