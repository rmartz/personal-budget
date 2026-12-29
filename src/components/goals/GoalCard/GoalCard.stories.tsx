import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { GoalCard } from "@/components/goals/GoalCard";

const meta: Meta<typeof GoalCard> = {
  component: GoalCard,
  title: "Goals/GoalCard",
};

export default meta;
type Story = StoryObj<typeof GoalCard>;

const baseGoal = {
  id: "goal-1",
  ledgerId: "ledger-1",
  name: "Emergency Fund",
  targetAmount: 10000,
  priority: 1,
  owedAmount: 0,
  purchases: [],
  closedPeriods: [],
};

export const PartiallyFunded: Story = {
  args: {
    goal: { ...baseGoal, fundedAmount: 3500 },
    rank: 1,
    ledgerName: "Primary",
  },
};

/** When it is expected to be funded, in place of its status (#1067). */
export const WithEta: Story = {
  args: {
    goal: { ...baseGoal, fundedAmount: 3500 },
    eta: { kind: "eta", date: new Date(2027, 2, 1) },
    rank: 1,
    ledgerName: "Primary",
  },
};

/** What a point on the card hits, as a click or tap there would. */
function hitAt(element: Element): Element | null {
  const box = element.getBoundingClientRect();
  return document.elementFromPoint(
    box.left + box.width / 2,
    box.top + box.height / 2,
  );
}

/**
 * The card opens its goal from anywhere but its tooltips: a click on its bar
 * reaches the stretched link, and one on the ETA date reaches its tooltip (#1067).
 */
export const OpensFromItsBar: Story = {
  args: {
    goal: { ...baseGoal, fundedAmount: 3500 },
    eta: { kind: "eta", date: new Date(2027, 2, 1) },
    rank: 1,
    ledgerName: "Primary",
  },
  play: async ({ canvasElement }) => {
    const bar = canvasElement.querySelector("[role='progressbar']");
    const trigger = canvasElement.querySelector(
      "[data-goal-eta] [data-slot='tooltip-trigger']",
    );
    await expect(bar).not.toBeNull();
    await expect(trigger).not.toBeNull();
    if (bar === null || trigger === null) return;
    await expect(hitAt(bar)?.closest("a")).not.toBeNull();
    await expect(hitAt(trigger)?.closest("[data-slot='tooltip-trigger']")).toBe(
      trigger,
    );
  },
};

/** The Ledger's Budgets take every deposit: no date, and why (#1067). */
export const NoRateLeft: Story = {
  args: {
    goal: { ...baseGoal, fundedAmount: 3500 },
    eta: { kind: "no-rate" },
    rank: 1,
    ledgerName: "Primary",
  },
};

export const TargetAboveCashCap: Story = {
  args: {
    goal: { ...baseGoal, fundedAmount: 3500 },
    ledgerCashCap: 5000,
    rank: 1,
    ledgerName: "Primary",
  },
};

export const MostlyFunded: Story = {
  args: {
    goal: { ...baseGoal, fundedAmount: 9000 },
    rank: 1,
    ledgerName: "Primary",
  },
};

export const FullyFunded: Story = {
  args: {
    goal: { ...baseGoal, fundedAmount: 10000 },
    rank: 1,
    ledgerName: "Primary",
  },
};

/** Purchases well past the target: it reads as overspent, not funded. */
export const Overspent: Story = {
  args: {
    goal: {
      ...baseGoal,
      name: "Silverthorne Ski Trip",
      targetAmount: 3000,
      fundedAmount: 7228.96,
      owedAmount: 0,
      purchases: [
        { id: "p1", amount: 5025.31, date: "2026-11-24" },
        { id: "p2", amount: 2203.65, date: "2026-12-16" },
      ],
    },
    rank: 1,
    ledgerName: "Spending",
  },
};

export const FullyFundedSinglePurchase: Story = {
  args: {
    goal: {
      id: "goal-2",
      ledgerId: "ledger-2",
      name: "New Laptop",
      targetAmount: 1500,
      fundedAmount: 1500,
      owedAmount: 0,
      priority: 2,
      purchases: [],
      closedPeriods: [],
    },
    rank: 1,
    ledgerName: "Tech Fund",
  },
};

export const UnfundedHighPriority: Story = {
  args: {
    goal: {
      id: "goal-3",
      ledgerId: "ledger-1",
      name: "Vacation to Japan",
      targetAmount: 5000,
      fundedAmount: 0,
      owedAmount: 0,
      priority: 1,
      purchases: [],
      closedPeriods: [],
    },
    rank: 1,
    ledgerName: "Travel",
  },
};

export const Closed: Story = {
  args: {
    goal: {
      id: "goal-5",
      ledgerId: "ledger-1",
      name: "Concert tickets",
      targetAmount: 150,
      fundedAmount: 150,
      owedAmount: 0,
      priority: 1,
      closedAt: "2026-02-20",
      closedPeriods: [],
      purchases: [{ id: "p1", amount: 150, date: "2026-02-20" }],
    },
    rank: 1,
    ledgerName: "Emergency Fund",
  },
};

/** Spent before it was fully funded: filled at its own priority. */
export const Owed: Story = {
  args: {
    goal: {
      ...baseGoal,
      name: "Flights to Lisbon",
      targetAmount: 1200,
      fundedAmount: 450,
      owedAmount: 750,
      purchases: [
        { id: "p1", amount: 1200, date: "2026-11-24", transactionId: "t1" },
      ],
    },
    rank: 1,
    ledgerName: "Travel",
  },
};

/** Closed while spent ahead: later deposits keep filling it. */
export const ClosedOwed: Story = {
  args: {
    goal: {
      ...baseGoal,
      name: "Flights to Lisbon",
      targetAmount: 1200,
      fundedAmount: 450,
      owedAmount: 750,
      closedAt: "2026-11-24",
      purchases: [
        { id: "p1", amount: 1200, date: "2026-11-24", transactionId: "t1" },
      ],
    },
    rank: 1,
    ledgerName: "Travel",
  },
};
