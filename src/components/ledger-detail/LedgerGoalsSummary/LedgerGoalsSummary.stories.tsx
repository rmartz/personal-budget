import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LedgerGoalsSummary } from "@/components/ledger-detail/LedgerGoalsSummary";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";

function makeGoal(
  id: string,
  name: string,
  priority: number,
  fundedAmount: number,
): FundedGoal {
  return {
    id,
    ledgerId: "rainy-day",
    name,
    targetAmount: 2000,
    fundedAmount,
    owedAmount: 0,
    priority,
    purchases: [],
    closedPeriods: [],
  };
}

const goals = [
  makeGoal("buffer", "Three-month buffer", 1, 2000),
  makeGoal("trip", "Beach trip", 2, 900),
  makeGoal("tires", "Winter tires", 3, 300),
  makeGoal("laptop", "New laptop", 4, 0),
  makeGoal("couch", "New couch", 5, 0),
];

const insurance = makeBillEntry();

const meta: Meta<typeof LedgerGoalsSummary> = {
  component: LedgerGoalsSummary,
  title: "Ledgers/LedgerGoalsSummary",
  args: {
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onAddBudget: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onAddGoal: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDeleteGoal: () => {},
    onEditGoal: () => Promise.resolve(),
    onReorderGoal: () => Promise.resolve(),
  },
};

export default meta;
type Story = StoryObj<typeof LedgerGoalsSummary>;

/** More than three open goals: the top three show, with a link to the rest. */
export const MoreThanThree: Story = { args: { openGoals: goals } };

/** Exactly three: every goal shows, and there is no link. */
export const ExactlyThree: Story = { args: { openGoals: goals.slice(0, 3) } };

export const Empty: Story = { args: { openGoals: [] } };

export const Loading: Story = { args: { isLoading: true, openGoals: [] } };

/** A ledger with a budget: it opens on Budgets, and the Goals tab lists every goal. */
export const WithBudgets: Story = {
  args: {
    openGoals: goals,
    budgets: {
      items: [
        {
          ...makeGoal("food", "Eating Out", 3, 500),
          refills: true,
          monthlyAmount: 60,
        },
      ],
      spent: { food: 320 },
      spentThisMonth: { food: 20 },
      onEdit: () => Promise.resolve(),
    },
  },
};

export const WithAddBill: Story = {
  args: {
    openGoals: goals.slice(0, 3),
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onAddBill: () => {},
  },
};

/** Bills on their own tab, marked as one would overdraw the ledger (#1346). */
export const BillsTab: Story = {
  args: {
    openGoals: goals.slice(0, 3),
    tab: "bills",
    budgets: {
      bills: {
        accounts: [],
        cards: [],
        facts: new Map([
          [insurance.bill.id, { ...insurance.facts, overdraws: true }],
        ]),
        hintMonth: "2027-01",
        onEdit: () => Promise.resolve(),
      },
      monthlyTargets: {
        bills: {
          nextMonth: { amount: 100, month: "2027-02" },
          thisMonth: { amount: 100, month: "2027-01" },
        },
        budgets: undefined,
      },
      items: [insurance.bill],
      onEdit: () => Promise.resolve(),
      spent: {},
      spentThisMonth: {},
    },
  },
};
