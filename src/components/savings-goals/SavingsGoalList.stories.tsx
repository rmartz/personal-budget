import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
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

/**
 * The ledger page's 360px goals column: the # column is dropped, the table
 * scrolls inside its card, and edit and the ⋯ menu stay pinned (#826).
 */
export const NarrowCard: Story = {
  ...PartiallyFunded,
  decorators: [
    (Story) => (
      <div className="w-[360px]">
        <Story />
      </div>
    ),
  ],
};

/** The narrowest a plain progress cell gets: the bar's minimum width (`min-w-12`) and the gap. */
const PLAIN_BAR_AND_GAP_PX = 48 + 8;

/**
 * A goal spent ahead of its funding, in the narrow card. Its "Spent ahead"
 * label sits under the bar and wraps, so it is never wider than a bar and a
 * percentage side by side: it adds no sideways scroll over a plain goal.
 */
export const NarrowCardSpentAhead: Story = {
  args: {
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDelete: () => {},
    goals: [
      {
        id: "goal-1",
        ledgerId: "ledger-1",
        name: "Three-month buffer",
        targetAmount: 9000,
        fundedAmount: 900,
        owedAmount: 2100,
        priority: 1,
        kind: "multi",
        purchases: [{ id: "p1", amount: 3000, date: "2026-12-18" }],
        closedPeriods: [],
      },
      {
        id: "goal-2",
        ledgerId: "ledger-1",
        name: "Vacation",
        targetAmount: 3000,
        fundedAmount: 450,
        owedAmount: 0,
        priority: 2,
        kind: "multi",
        purchases: [],
        closedPeriods: [],
      },
    ],
  },
  decorators: NarrowCard.decorators,
  play: async ({ canvasElement }) => {
    const [spentAhead, plain] = canvasElement.querySelectorAll(
      "[data-goal-progress]",
    );
    const owedLabel = spentAhead?.lastElementChild;
    const percent = plain?.lastElementChild;
    if (!owedLabel || !percent) throw new Error("Expected two progress cells");
    await expect(owedLabel.textContent).toContain(
      SAVINGS_GOAL_LIST_ITEM_COPY.owedLabel,
    );
    await expect(owedLabel.getBoundingClientRect().width).toBeLessThanOrEqual(
      PLAIN_BAR_AND_GAP_PX + percent.getBoundingClientRect().width,
    );
  },
};

/**
 * A swap that never finishes saving: after one move, every goal's move items
 * stay disabled, so a second click can't undo it (#864).
 */
export const ReorderNeverSaves: Story = {
  ...PartiallyFunded,
  args: {
    ...PartiallyFunded.args,
    onReorder: () => new Promise(() => undefined),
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
