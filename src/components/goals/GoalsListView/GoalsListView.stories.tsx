import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { GoalsListView } from "@/components/goals/GoalsListView";

const meta: Meta<typeof GoalsListView> = {
  component: GoalsListView,
  title: "Goals/GoalsListView",
};

export default meta;
type Story = StoryObj<typeof GoalsListView>;

const ledgerNames = {
  "ledger-1": "Primary",
  "ledger-2": "Travel Fund",
};

export const ErrorState: Story = {
  args: {
    goals: [],
    ledgerNames,
    isLoading: false,
    error: new Error("Firebase permission denied"),
  },
};

export const Empty: Story = {
  args: {
    goals: [],
    ledgerNames,
    onAddGoal: () => undefined,
    isLoading: false,
  },
};

export const Loading: Story = {
  args: {
    goals: [],
    ledgerNames,
    isLoading: true,
  },
};

export const PartiallyFunded: Story = {
  args: {
    ledgerNames,
    ledgerCashCaps: { "ledger-1": 5000 },
    isLoading: false,
    goals: [
      {
        id: "goal-1",
        ledgerId: "ledger-1",
        name: "Emergency Fund",
        targetAmount: 10000,
        fundedAmount: 3500,
        owedAmount: 0,
        priority: 1,
        purchases: [],
        closedPeriods: [],
      },
      {
        id: "goal-2",
        ledgerId: "ledger-2",
        name: "Vacation to Japan",
        targetAmount: 5000,
        fundedAmount: 1200,
        owedAmount: 0,
        priority: 2,
        purchases: [],
        closedPeriods: [],
      },
    ],
  },
};

export const FullyFunded: Story = {
  args: {
    ledgerNames,
    isLoading: false,
    goals: [
      {
        id: "goal-1",
        ledgerId: "ledger-1",
        name: "Emergency Fund",
        targetAmount: 10000,
        fundedAmount: 10000,
        owedAmount: 0,
        priority: 1,
        purchases: [],
        closedPeriods: [],
      },
    ],
  },
};

export const MixedStates: Story = {
  args: {
    ledgerNames,
    isLoading: false,
    goals: [
      {
        id: "goal-1",
        ledgerId: "ledger-1",
        name: "Emergency Fund",
        targetAmount: 10000,
        fundedAmount: 10000,
        owedAmount: 0,
        priority: 1,
        purchases: [],
        closedPeriods: [],
      },
      {
        id: "goal-2",
        ledgerId: "ledger-2",
        name: "Vacation to Japan",
        targetAmount: 5000,
        fundedAmount: 1200,
        owedAmount: 0,
        priority: 2,
        purchases: [],
        closedPeriods: [],
      },
      {
        id: "goal-3",
        ledgerId: "ledger-1",
        name: "New Car",
        targetAmount: 25000,
        fundedAmount: 8000,
        owedAmount: 0,
        priority: 3,
        purchases: [],
        closedPeriods: [],
      },
      {
        id: "goal-4",
        ledgerId: "ledger-2",
        name: "Home Renovation",
        targetAmount: 15000,
        fundedAmount: 15000,
        owedAmount: 0,
        priority: 4,
        purchases: [],
        closedPeriods: [],
      },
    ],
  },
};

/** Every open goal with its ETA, sorted By ETA: no date sorts last (#1067). */
export const SortedByEta: Story = {
  args: {
    ...MixedStates.args,
    goalEtas: new Map([
      ["goal-1", { kind: "funded" }],
      ["goal-2", { kind: "eta", date: new Date(2027, 8, 1) }],
      ["goal-3", { kind: "no-rate" }],
      ["goal-4", { kind: "funded" }],
    ]),
    sort: "eta",
  },
};

const closedGoals = [
  {
    id: "goal-5",
    ledgerId: "ledger-2",
    name: "Concert tickets",
    targetAmount: 150,
    fundedAmount: 150,
    owedAmount: 0,
    priority: 1,
    closedAt: "2026-02-20",
    closedPeriods: [],
    purchases: [{ id: "p1", amount: 150, date: "2026-02-20" }],
  },
  {
    id: "goal-6",
    ledgerId: "ledger-1",
    name: "Kitchen remodel",
    targetAmount: 8000,
    fundedAmount: 7400,
    owedAmount: 0,
    priority: 2,
    closedAt: "2026-03-14",
    closedPeriods: [],
    purchases: [
      { id: "p2", amount: 5200, date: "2026-01-10" },
      { id: "p3", amount: 2200, date: "2026-03-14" },
    ],
  },
];

export const ClosedGoals: Story = {
  args: {
    goals: closedGoals,
    ledgerNames,
    isLoading: false,
    status: "closed",
  },
};

/** `/goals?ledger=ledger-1&status=closed`: the clear link keeps the tab. */
export const ClosedGoalsFilteredByLedger: Story = {
  args: { ...ClosedGoals.args, ledgerFilter: "ledger-1" },
};

/** `/goals?ledger=ledger-2`: only Travel Fund's goals, with a way back to all. */
export const FilteredByLedger: Story = {
  args: { ...MixedStates.args, ledgerFilter: "ledger-2" },
};
