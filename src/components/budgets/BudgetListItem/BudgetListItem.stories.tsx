import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";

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

/** A lower amount leaves it more than next month needs (#1376). */
export const KeptForLater: Story = {
  args: {
    budget: {
      ...budget,
      collected: [
        { amount: 60, month: "2026-03" },
        { amount: 60, month: "2026-04" },
        { amount: 40, month: "2026-05" },
      ],
    },
  },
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
 * Dragged: opaque, so the rows it passes don't show through it (#1450). The
 * test adds a translucent background, as a new kind of row might on hover.
 */
export const Dragging: Story = {
  args: {
    drag: {
      handle: undefined,
      isDragging: true,
      rowStyle: {},
      setRowRef: () => undefined,
    },
  },
  play: async ({ canvasElement }) => {
    const row = canvasElement.querySelector("tbody tr");
    const background = () =>
      row === null ? "" : getComputedStyle(row).backgroundColor;
    const own = background();
    await expect(own).toMatch(/^(oklab|oklch|rgb)\([^/]+\)$/);
    row?.classList.add("bg-muted/30");
    await expect(background()).toBe(own);
    row?.classList.remove("bg-muted/30");
  },
};

/** $100 a week, in the week from Monday March 9 (#1307). */
const weekly: FundedBudget = {
  ...budget,
  cadence: { anchorOn: "2026-03-02", every: 1, unit: "week" },
  collected: [
    { amount: 434.82, month: "2026-03" },
    { amount: 217.41, month: "2026-04" },
  ],
  fundedAmount: 900,
  id: "groceries",
  monthlyAmount: undefined,
  name: "Groceries",
  period: {
    availableAmount: 64,
    carriedInAmount: 44,
    end: "2026-03-15",
    nextMonthTarget: 434.82,
    start: "2026-03-09",
  },
  periodAmount: 100,
  targetAmount: undefined,
};

export const Weekly: Story = { args: { budget: weekly } };

/** Its cap was lowered below what it carried over, so it waits (#1398). */
export const WeeklyCapWaiting: Story = {
  args: { budget: { ...weekly, targetAmount: 20 } },
};

/** Spending past the week comes off the next one, never a warning. */
export const WeeklySpentAhead: Story = {
  args: {
    budget: {
      ...weekly,
      period: {
        availableAmount: -50,
        carriedInAmount: 0,
        end: "2026-03-15",
        nextMonthTarget: 434.82,
        start: "2026-03-09",
      },
    },
  },
};

/** What it carried over stays whole once it has spent all of it (#1451). */
export const WeeklySpentAheadPastCarriedOver: Story = {
  args: {
    budget: {
      ...weekly,
      period: {
        availableAmount: -50,
        carriedInAmount: 44,
        end: "2026-03-15",
        nextMonthTarget: 434.82,
        start: "2026-03-09",
      },
    },
  },
};

/** Moving its days can leave next month needing nothing more. */
export const WeeklyNextMonthCovered: Story = {
  args: {
    budget: {
      ...weekly,
      collected: [{ amount: 434.82, month: "2026-03" }],
      period: {
        availableAmount: 64,
        carriedInAmount: 44,
        end: "2026-03-15",
        nextMonthTarget: 0,
        start: "2026-03-09",
      },
    },
  },
};

export const EveryTwoWeeks: Story = {
  args: {
    budget: {
      ...weekly,
      cadence: { anchorOn: "2026-03-02", every: 2, unit: "week" },
      periodAmount: 200,
      targetAmount: 50,
    },
  },
};

export const TwiceAMonth: Story = {
  args: {
    budget: {
      ...weekly,
      cadence: {
        anchorOn: "2026-03-01",
        every: 1,
        secondDay: 15,
        unit: "twiceMonthly",
      },
      periodAmount: 80,
      targetAmount: 0,
    },
  },
};

export const WeeklyNarrowCard: Story = {
  args: { budget: weekly },
  parameters: { narrowCard: true },
};

/**
 * In a narrow card, such as on a phone, the row's bar and amounts show under
 * its name, so the table fits without scrolling sideways (#1262).
 */
export const NarrowCard: Story = { parameters: { narrowCard: true } };
