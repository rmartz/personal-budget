import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { LedgerDetailView } from "@/components/ledger-detail/LedgerDetailView";
import {
  ledgerDetailStoryArgs,
  mockBill,
  mockBills,
  mockBudget,
  mockGoal,
  mockTransactions,
} from "@/components/ledger-detail/LedgerDetailView-stories/fixtures";
import {
  expectActionsVisible,
  expectGoalsAboveTransactions,
  expectGoalsTableFits,
  expectHeadingInPageColumn,
  expectPageWithinViewport,
  expectTransactionsFit,
  getGoalPriorityDisplay,
  getGoalsScroller,
} from "@/components/ledger-detail/LedgerDetailView-stories/layout-checks";

/** The ledger page at phone, tablet and desktop widths. */
const meta: Meta<typeof LedgerDetailView> = {
  title: "Ledgers/LedgerDetailView/Layout",
  component: LedgerDetailView,
  parameters: { layout: "fullscreen" },
  args: ledgerDetailStoryArgs,
};

export default meta;
type Story = StoryObj<typeof LedgerDetailView>;

/**
 * At phone width both tables stack, so each fits its card: the goals drop
 * their # column and show progress and target under each name (#1262), and
 * the transactions show their date and balance under the description
 * (#1207).
 */
export const Mobile: Story = {
  // A budget's notes are the longest a row has (#1262).
  args: { budgets: [mockBudget] },
  globals: { viewport: { value: "phone375" } },
  parameters: {
    viewport: {
      options: {
        phone375: {
          name: "Phone (375px)",
          styles: { height: "812px", width: "375px" },
          type: "mobile",
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await expectPageWithinViewport(canvasElement);
    await expectGoalsAboveTransactions(canvasElement);
    const scroller = getGoalsScroller(canvasElement);
    await expect(scroller.scrollWidth).toBeLessThanOrEqual(
      scroller.clientWidth,
    );
    await expect(getGoalPriorityDisplay(canvasElement)).toBe("none");
    await expectTransactionsFit(canvasElement);
    await expectActionsVisible(canvasElement);
  },
};

/** At tablet width the goals card is full width, so its table fits. */
export const Tablet: Story = {
  // A budget's notes are the longest a row has (#1262).
  args: { budgets: [mockBudget] },
  globals: { viewport: { value: "tablet820" } },
  parameters: {
    viewport: {
      options: {
        tablet820: {
          name: "Tablet (820px)",
          styles: { height: "1180px", width: "820px" },
          type: "tablet",
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await expectPageWithinViewport(canvasElement);
    await expectGoalsAboveTransactions(canvasElement);
    await expectGoalsTableFits(canvasElement);
    await expectActionsVisible(canvasElement);
  },
};

/**
 * The narrowest card that shows the wide table (48rem), with large amounts: it
 * still fits beside the actions' column (#1302).
 */
export const NarrowestWideTable: Story = {
  args: {
    budgets: [
      {
        ...mockBudget,
        collected: [{ amount: 12345.67, month: "2100-01" }],
        fundedAmount: 12345.67 * 2,
        monthlyAmount: 12345.67,
        targetAmount: 12345.67,
      },
    ],
    // One goal overspent, and one with the longest date: their labels stay on
    // one line.
    goalEtas: new Map([
      ["goal-eta", { date: new Date(2027, 8, 1), kind: "eta" }],
    ]),
    savingsGoals: [
      {
        ...mockGoal,
        fundedAmount: 12345.67,
        purchases: [{ amount: 12345.67, date: "2026-03-09", id: "p1" }],
        targetAmount: 10000.89,
      },
      {
        ...mockGoal,
        fundedAmount: 12345.67,
        id: "goal-eta",
        targetAmount: 23456.78,
      },
    ],
  },
  globals: { viewport: { value: "tablet802" } },
  parameters: {
    viewport: {
      options: {
        tablet802: {
          name: "Narrow tablet (802px)",
          styles: { height: "1180px", width: "802px" },
          type: "tablet",
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await expectPageWithinViewport(canvasElement);
    await expectGoalsAboveTransactions(canvasElement);
    await expectGoalsTableFits(canvasElement);
    await expectActionsVisible(canvasElement);
  },
};

/** The same for the Bills tab, whose rows have their own columns (#1346). */
export const NarrowestWideBillsTable: Story = {
  ...NarrowestWideTable,
  args: {
    bills: mockBills,
    budgets: [
      {
        ...mockBill,
        // Its amount is an estimate, which its next payment says.
        bill: { nextDueOn: "2100-09-30" },
        cadence: { anchorOn: "2100-09-30", every: 3, unit: "month" },
        collected: [{ amount: 12345.67, month: "2100-01" }],
        fundedAmount: 24691.34,
        periodAmount: 12345.67,
      },
    ],
    tab: "bills",
  },
};

/**
 * A phone held sideways: the goals card is too narrow for the wide table, so
 * its rows stack as on a phone, and it fits without scrolling sideways
 * (#1262), which a swipe on a touch screen would fight.
 */
export const PhoneSideways: Story = {
  args: { budgets: [mockBudget] },
  globals: { viewport: { value: "phone740" } },
  parameters: {
    viewport: {
      options: {
        phone740: {
          name: "Phone sideways (740px)",
          styles: { height: "360px", width: "740px" },
          type: "mobile",
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await expectPageWithinViewport(canvasElement);
    const scroller = getGoalsScroller(canvasElement);
    await expect(scroller.scrollWidth).toBeLessThanOrEqual(
      scroller.clientWidth,
    );
    await expect(getGoalPriorityDisplay(canvasElement)).toBe("none");
    await expectTransactionsFit(canvasElement);
  },
};

/**
 * Large amounts make the transaction table wider, and it scrolls inside its
 * card instead of widening the page.
 */
export const SmallDesktop: Story = {
  args: {
    transactions: mockTransactions.map((tx) => ({
      ...tx,
      amount: tx.amount * 1000,
    })),
  },
  globals: { viewport: { value: "desktop1024" } },
  parameters: {
    viewport: {
      options: {
        desktop1024: {
          name: "Small desktop (1024px)",
          styles: { height: "768px", width: "1024px" },
          type: "desktop",
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await expectPageWithinViewport(canvasElement);
    await expectGoalsAboveTransactions(canvasElement);
    await expectGoalsTableFits(canvasElement);
    await expectActionsVisible(canvasElement);
  },
};

/** At 1280px both cards fill the centred page column. */
export const Desktop: Story = {
  globals: { viewport: { value: "desktop1280" } },
  parameters: {
    viewport: {
      options: {
        desktop1280: {
          name: "Desktop (1280px)",
          styles: { height: "800px", width: "1280px" },
          type: "desktop",
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await expectPageWithinViewport(canvasElement);
    await expectHeadingInPageColumn(canvasElement);
    await expectGoalsAboveTransactions(canvasElement);
    await expectGoalsTableFits(canvasElement);
    await expectActionsVisible(canvasElement);
  },
};
