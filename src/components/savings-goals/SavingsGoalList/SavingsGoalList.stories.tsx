import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import { SavingsGoalListView } from "@/components/savings-goals/SavingsGoalList";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";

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
        purchases: [],
        closedPeriods: [],
      },
    ],
  },
  // Each row's actions panel is the row's colour, on both shades.
  play: async ({ canvasElement }) => {
    const rows = [...canvasElement.querySelectorAll("tbody tr")];
    const shades = rows.map((row) => getComputedStyle(row).backgroundColor);
    const panels = rows.map((row) => {
      const panel = row.querySelector("[data-goal-actions]");
      return panel === null ? "" : getComputedStyle(panel).backgroundColor;
    });
    await expect(panels).toEqual(shades);
    await expect(new Set(shades).size).toBe(2);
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

/**
 * A goal spent ahead of its funding, in the narrow card. Its "Spent ahead"
 * label shows under the name with its bar, and the table still fits the
 * card: nothing scrolls sideways (#1262).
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
        purchases: [],
        closedPeriods: [],
      },
    ],
  },
  decorators: NarrowCard.decorators,
  play: async ({ canvasElement }) => {
    const scroller = canvasElement.querySelector("[data-goals-scroller]");
    const owedLabel = canvasElement.querySelector<HTMLElement>(
      "[data-goal-progress-narrow] > :last-child",
    );
    if (!scroller || !owedLabel) {
      throw new Error("Expected a spent-ahead goal");
    }
    await expect(owedLabel.textContent).toContain(
      SAVINGS_GOAL_LIST_ITEM_COPY.owedLabel,
    );
    await expect(owedLabel.getBoundingClientRect().width).toBeGreaterThan(0);
    await expect(scroller.scrollWidth).toBeLessThanOrEqual(
      scroller.clientWidth,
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
        purchases: [],
        closedPeriods: [],
      },
    ],
  },
};

/** A ledger's list with budgets ranked among its goals (#759). */
export const WithBudgets: Story = {
  args: {
    ...PartiallyFunded.args,
    budgets: {
      items: [
        {
          id: "food",
          ledgerId: "ledger-1",
          name: "Eating Out",
          targetAmount: 300,
          fundedAmount: 500,
          owedAmount: 0,
          priority: 2,
          refills: true,
          monthlyAmount: 60,
          purchases: [],
          closedPeriods: [],
        },
      ],
      spent: { food: 320 },
      spentThisMonth: { food: 20 },
      onEdit: () => Promise.resolve(),
    },
  },
};

/** The Bills alone, under their own headings (#1291, #1346). */
export const WithBills: Story = {
  args: {
    ...WithBudgets.args,
    lists: "bills",
    budgets: {
      ...WithBudgets.args?.budgets,
      items: [
        {
          id: "phone",
          ledgerId: "ledger-1",
          name: "Phone",
          fundedAmount: 60,
          owedAmount: 0,
          priority: 1,
          refills: true,
          bill: { isFixed: true, nextDueOn: "2027-01-15" },
          cadence: { anchorOn: "2027-01-15", every: 1, unit: "month" },
          periodAmount: 60,
          purchases: [],
          closedPeriods: [],
        },
        ...(WithBudgets.args?.budgets?.items ?? []),
      ],
      spent: { food: 320 },
      spentThisMonth: { food: 20 },
      onEdit: () => Promise.resolve(),
      bills: {
        accounts: [],
        cards: [],
        facts: new Map([
          [
            "phone",
            {
              collectingAmount: 60,
              editedUpcomingCount: 0,
              heldAmount: 60,
              heldBeforeAmount: 60,
              nextPayment: {
                amount: 60,
                dueOn: "2027-01-15",
                estimated: false,
              },
              overdraws: false,
              paidThisMonthAmount: 0,
              projectedFromAmount: 60,
            },
          ],
        ]),
        hintMonth: "2027-01",
        onEdit: () => Promise.resolve(),
      },
    },
  },
};

/** The same in the ledger page's 360px column. */
export const NarrowCardWithBills: Story = {
  ...WithBills,
  decorators: NarrowCard.decorators,
};

const rent = makeBillEntry({
  bill: {
    cadence: { anchorOn: "2027-03-03", every: 1, unit: "month" },
    id: "rent",
    name: "Rent",
    periodAmount: 900,
    priority: 2,
  },
});
const carInsurance = makeBillEntry();

/**
 * Bills by average monthly cost (#1446): Rent comes first, though Car
 * Insurance is ahead of it by stored priority.
 */
export const BillsByMonthlyCost: Story = {
  args: {
    ...WithBills.args,
    budgets: {
      items: [carInsurance.bill, rent.bill],
      spent: {},
      spentThisMonth: {},
      onEdit: () => Promise.resolve(),
      bills: {
        accounts: [],
        cards: [],
        facts: new Map([
          [carInsurance.bill.id, carInsurance.facts],
          [rent.bill.id, rent.facts],
        ]),
        hintMonth: "2027-01",
        onEdit: () => Promise.resolve(),
      },
    },
  },
};
