import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { GoalPurchaseSummary } from "./GoalPurchaseSummary";

const meta: Meta<typeof GoalPurchaseSummary> = {
  component: GoalPurchaseSummary,
  title: "GoalPurchase/GoalPurchaseSummary",
};

export default meta;
type Story = StoryObj<typeof GoalPurchaseSummary>;

export const NothingSpent: Story = {
  args: {
    ledgerCashBalance: 10000,
    purchaseNotes: { t1: "Airfare", t2: "Airport transfer" },
    progress: {
      coveredAmount: 1200,
      fundedAvailable: 1200,
      isFullyFunded: false,
      leftToFund: 1800,
      leftToSpend: 0,
      spentAmount: 0,
    },
    purchases: [],
  },
};

export const PartlySpent: Story = {
  args: {
    ledgerCashBalance: 10000,
    purchaseNotes: { t1: "Airfare", t2: "Airport transfer" },
    progress: {
      coveredAmount: 1200,
      fundedAvailable: 474.5,
      isFullyFunded: false,
      leftToFund: 1800,
      leftToSpend: 0,
      spentAmount: 725.5,
    },
    purchases: [
      {
        id: "p1",
        amount: 640,
        date: "2026-03-09",
        transactionId: "t1",
      },
      {
        id: "p2",
        amount: 85.5,
        date: "2026-04-02",
        transactionId: "t2",
      },
    ],
  },
};

export const SpentBeyondFunding: Story = {
  args: {
    ledgerCashBalance: 10000,
    purchaseNotes: { t1: "Airfare", t2: "Airport transfer" },
    progress: {
      coveredAmount: 900,
      fundedAvailable: 0,
      isFullyFunded: false,
      leftToFund: 2100,
      leftToSpend: 0,
      spentAmount: 900,
    },
    purchases: [
      { id: "p1", amount: 900, date: "2026-03-09", transactionId: "t1" },
    ],
  },
};

export const FundedBeyondCash: Story = {
  args: {
    ledgerCashBalance: 200,
    purchaseNotes: { t1: "Airfare", t2: "Airport transfer" },
    progress: {
      coveredAmount: 1200,
      fundedAvailable: 474.5,
      isFullyFunded: false,
      leftToFund: 1800,
      leftToSpend: 0,
      spentAmount: 725.5,
    },
    purchases: [
      {
        id: "p1",
        amount: 725.5,
        date: "2026-03-09",
        transactionId: "t1",
      },
    ],
  },
};
