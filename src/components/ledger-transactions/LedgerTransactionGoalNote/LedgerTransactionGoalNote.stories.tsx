import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LedgerTransactionGoalNote } from "@/components/ledger-transactions/LedgerTransactionGoalNote";

const meta = {
  component: LedgerTransactionGoalNote,
} satisfies Meta<typeof LedgerTransactionGoalNote>;

export default meta;
type Story = StoryObj<typeof meta>;

export const LinkedGoal: Story = {
  args: {
    goalLink: {
      goalId: "vacation",
      goalName: "Vacation",
      isGoalDeleted: false,
    },
  },
};

export const DeletedGoal: Story = {
  args: {
    goalLink: { goalId: "sofa", isGoalDeleted: true },
  },
};

export const GoalNotLoaded: Story = {
  args: {
    goalLink: { goalId: "sofa", isGoalDeleted: false },
  },
};

export const GoalTransfer: Story = {
  args: { isGoalTransfer: true },
};

export const BudgetSpending: Story = {
  args: {
    goalLink: {
      goalId: "food",
      goalName: "Eating Out",
      isGoalDeleted: false,
      isBudget: true,
    },
  },
};

export const DeletedBudget: Story = {
  args: {
    goalLink: { goalId: "food", isGoalDeleted: true, isBudget: true },
  },
};

/** A Bill's payment (#1291). */
export const BillPayment: Story = {
  args: {
    isBillPayment: true,
    goalLink: { goalId: "phone", goalName: "Phone", isGoalDeleted: false },
  },
};

export const DeletedBill: Story = {
  args: {
    isBillPayment: true,
    goalLink: { goalId: "phone", isGoalDeleted: true },
  },
};

/** A deposit earmarked for a goal (#981). */
export const Earmark: Story = {
  args: {
    goalLink: {
      goalId: "trip",
      goalName: "Trip",
      isGoalDeleted: false,
      isEarmark: true,
    },
  },
};

/** A deposit whose goal has moved to another ledger, or been deleted. */
export const EarmarkGoalGone: Story = {
  args: {
    goalLink: { goalId: "trip", isGoalDeleted: true, isEarmark: true },
  },
};

/** A one-off deposit (#849), left out of goal projections. */
export const OneOffDeposit: Story = {
  args: { isOneOff: true },
};
