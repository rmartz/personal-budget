import type { Meta, StoryObj } from "@storybook/nextjs-vite";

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
  expectPageWithinViewport,
} from "@/components/ledger-detail/LedgerDetailView-stories/layout-checks";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

/** Each tab's wide table in the narrowest card that shows it. */
const meta: Meta<typeof LedgerDetailView> = {
  title: "Ledgers/LedgerDetailView/Narrowest Wide Table",
  component: LedgerDetailView,
  parameters: { layout: "fullscreen" },
  args: ledgerDetailStoryArgs,
};

export default meta;
type Story = StoryObj<typeof LedgerDetailView>;

/**
 * The narrowest card that shows the wide table (48rem), with large amounts: it
 * still fits beside the actions' column (#1302).
 */
export const Budgets: Story = {
  args: {
    budgets: [
      {
        ...mockBudget,
        collected: [{ amount: 12345.67, month: "2100-01" }],
        fundedAmount: 12345.67 * 2,
        monthlyAmount: 12345.67,
        targetAmount: 12345.67,
      },
      // Spent ahead, so its note has an info icon too.
      {
        ...mockBudget,
        collected: [{ amount: 12345.67, month: "2100-01" }],
        fundedAmount: 12345.67,
        id: "budget-ahead",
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
    transactions: [
      ...mockTransactions,
      {
        amount: 2345.67,
        createdAt: new Date("2026-01-01T12:00:00.000Z"),
        date: "2026-05-12",
        description: "Catering",
        goalId: "budget-ahead",
        id: "tx-ahead",
        ledgerId: "ledger-1",
        order: "V",
        type: BudgetLedgerTransactionType.Expense,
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

/** The same for the Goals tab (#1446). */
export const Goals: Story = {
  ...Budgets,
  args: { ...Budgets.args, tab: "goals" },
};

/** The same for the Bills tab, whose rows have their own columns (#1346). */
export const Bills: Story = {
  ...Budgets,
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

const twoWeekBudget = {
  ...mockBudget,
  cadence: { anchorOn: "2100-01-01", every: 2, unit: "week" as const },
  collected: [{ amount: 12345.67, month: "2100-01" }],
  fundedAmount: 24691.34,
  monthlyAmount: undefined,
  period: {
    availableAmount: 12345.67,
    carriedOverAmount: 10345.67,
    end: "2100-01-28",
    nextMonthTarget: 26845.67,
    start: "2100-01-15",
  },
  periodAmount: 12345.67,
  targetAmount: 12345.67,
};

/** The same for Budgets that repeat faster, whose notes are longer (#1307). */
export const FasterBudgets: Story = {
  ...Budgets,
  args: {
    ...Budgets.args,
    budgets: [
      twoWeekBudget,
      {
        ...twoWeekBudget,
        id: "budget-ahead",
        period: {
          ...twoWeekBudget.period,
          availableAmount: -2345.67,
          carriedOverAmount: 0,
        },
      },
    ],
  },
};
