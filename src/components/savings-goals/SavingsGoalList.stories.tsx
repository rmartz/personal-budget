import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { SavingsGoalListView } from "@/components/savings-goals/SavingsGoalList";

const meta: Meta<typeof SavingsGoalListView> = {
  component: SavingsGoalListView,
  title: "Savings Goals/SavingsGoalList",
  args: {
    onEdit: () => Promise.resolve(),
    onReorder: () => Promise.resolve(),
  },
};

export default meta;
type Story = StoryObj<typeof SavingsGoalListView>;

export const Empty: Story = {
  args: {
    goals: [],
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDelete: () => {},
  },
};

export const PartiallyFunded: Story = {
  args: {
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDelete: () => {},
    goals: [
      {
        id: "goal-1",
        ledgerId: "ledger-1",
        name: "Emergency Fund",
        targetAmount: 10000,
        fundedAmount: 3500,
        owedAmount: 0,
        priority: 1,
        kind: "single",
        purchases: [],
        closedPeriods: [],
      },
      {
        id: "goal-2",
        ledgerId: "ledger-1",
        name: "Vacation",
        targetAmount: 2000,
        fundedAmount: 750,
        owedAmount: 0,
        priority: 2,
        kind: "single",
        purchases: [],
        closedPeriods: [],
      },
      {
        id: "goal-3",
        ledgerId: "ledger-1",
        name: "New Car",
        targetAmount: 15000,
        fundedAmount: 1000,
        owedAmount: 0,
        priority: 3,
        kind: "single",
        purchases: [],
        closedPeriods: [],
      },
    ],
  },
};

export const FullyFunded: Story = {
  args: {
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDelete: () => {},
    goals: [
      {
        id: "goal-1",
        ledgerId: "ledger-1",
        name: "Emergency Fund",
        targetAmount: 10000,
        fundedAmount: 10000,
        owedAmount: 0,
        priority: 1,
        kind: "single",
        purchases: [],
        closedPeriods: [],
      },
      {
        id: "goal-2",
        ledgerId: "ledger-1",
        name: "Vacation",
        targetAmount: 2000,
        fundedAmount: 2000,
        owedAmount: 0,
        priority: 2,
        kind: "single",
        purchases: [],
        closedPeriods: [],
      },
    ],
  },
};
