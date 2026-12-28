import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { BudgetListItemView } from "@/components/budgets/BudgetListItem";
import { CLOSED_SWIPE } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/closed-swipe";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

const budget: FundedBudget = {
  id: "eating-out",
  ledgerId: "ledger-1",
  name: "Eating Out",
  targetAmount: 300,
  monthlyAmount: 60,
  priority: 1,
  refills: true,
  createdAt: "2026-01-01",
  closedPeriods: [],
  purchases: [],
  // $60 for March and $40 collected for April, shown in March; the rest of
  // what it holds carried over from earlier months.
  collected: [
    { amount: 60, month: "2026-03" },
    { amount: 40, month: "2026-04" },
  ],
  fundedAmount: 500,
  owedAmount: 0,
};

const meta = {
  title: "Budgets/BudgetListItem",
  component: BudgetListItemView,
  decorators: [
    (Story, { parameters }) => (
      // A wide card: at least the goals table's 48rem breakpoint. A story
      // with `narrowCard` gets a phone's card instead.
      <table
        className={
          parameters["narrowCard"] === true
            ? "@container w-[22rem]"
            : "@container w-[52rem]"
        }
      >
        <tbody>
          <Story />
        </tbody>
      </table>
    ),
  ],
  args: {
    swipe: CLOSED_SWIPE,
    budget,
    spentAmount: 318,
    spentThisMonthAmount: 18,
    month: "2026-03",
    rank: 1,
    deleteDialogOpen: false,
    editDialogOpen: false,
    onDeleteDialogOpenChange: fn(),
    onEditDialogOpenChange: fn(),
    onDeleteConfirm: fn(),
    onEdit: fn(() => Promise.resolve()),
  },
} satisfies Meta<typeof BudgetListItemView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PartlySpent: Story = {};

export const Full: Story = {
  args: { spentAmount: 200, spentThisMonthAmount: 0 },
};

export const SpentAhead: Story = {
  args: { spentAmount: 490, spentThisMonthAmount: 190 },
};

/** Uncapped (#1082): it collects its monthly amount every month, without limit. */
export const Uncapped: Story = {
  args: { budget: { ...budget, fundedAmount: 1200, targetAmount: undefined } },
};

export const DeleteUsed: Story = { args: { deleteDialogOpen: true } };

export const DeleteUnused: Story = {
  args: { deleteDialogOpen: true, removedOutright: true, spentAmount: 0 },
};

/**
 * In a narrow card, such as on a phone, the row's bar and amounts show under
 * its name, so the table fits without scrolling sideways (#1262).
 */
export const NarrowCard: Story = { parameters: { narrowCard: true } };
