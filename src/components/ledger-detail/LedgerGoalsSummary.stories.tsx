import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LedgerGoalsSummary } from "@/components/ledger-detail/LedgerGoalsSummary";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";

function makeGoal(
  id: string,
  name: string,
  priority: number,
  fundedAmount: number,
): FundedSavingsGoal {
  return {
    id,
    ledgerId: "rainy-day",
    name,
    targetAmount: 2000,
    fundedAmount,
    priority,
    kind: "single",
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

const meta: Meta<typeof LedgerGoalsSummary> = {
  component: LedgerGoalsSummary,
  title: "Ledgers/LedgerGoalsSummary",
  args: {
    ledgerId: "rainy-day",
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

/** Three or fewer: every goal shows, and there is no link. */
export const ThreeOrFewer: Story = { args: { openGoals: goals.slice(0, 2) } };

export const Empty: Story = { args: { openGoals: [] } };

export const Loading: Story = { args: { isLoading: true, openGoals: [] } };
