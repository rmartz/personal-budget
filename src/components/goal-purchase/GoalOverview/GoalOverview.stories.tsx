import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { GoalOverview } from "@/components/goal-purchase/GoalOverview";

const meta: Meta<typeof GoalOverview> = {
  component: GoalOverview,
  title: "GoalPurchase/GoalOverview",
};

export default meta;
type Story = StoryObj<typeof GoalOverview>;

const goal = {
  id: "vacation",
  ledgerId: "emergency-fund",
  name: "Vacation",
  targetAmount: 3000,
  fundedAmount: 650,
  owedAmount: 0,
  priority: 2,
  purchases: [{ id: "airfare", amount: 400, date: "2026-03-09" }],
  closedPeriods: [],
};

export const Expected: Story = {
  args: {
    eta: { kind: "eta", date: new Date(2027, 5, 1) },
    goal,
    ledgerCashBalance: 5000,
  },
};

export const NoHistoryYet: Story = {
  args: { eta: { kind: "no-history" }, goal, ledgerCashBalance: 5000 },
};

export const BudgetsTakeAll: Story = {
  args: { eta: { kind: "no-rate" }, goal, ledgerCashBalance: 5000 },
};

/** Unspent funding above the Ledger's cash would draw on Investments. */
export const UnspentBeyondCash: Story = {
  args: { ...Expected.args, ledgerCashBalance: 100 },
};

export const Owed: Story = {
  args: {
    eta: { kind: "eta", date: new Date(2027, 5, 1) },
    goal: {
      ...goal,
      fundedAmount: 200,
      owedAmount: 200,
      purchases: [
        { id: "airfare", amount: 400, date: "2026-03-09", transactionId: "t" },
      ],
    },
    ledgerCashBalance: 5000,
  },
};

export const Closed: Story = {
  args: {
    eta: { kind: "funded" },
    goal: { ...goal, closedAt: "2026-03-09", fundedAmount: 400 },
    ledgerCashBalance: 5000,
  },
};
