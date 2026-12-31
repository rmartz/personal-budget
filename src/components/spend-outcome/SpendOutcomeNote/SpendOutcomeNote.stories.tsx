import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { SpendOutcomeNote } from "@/components/spend-outcome/SpendOutcomeNote/SpendOutcomeNote";

const meta: Meta<typeof SpendOutcomeNote> = {
  args: {
    budgetName: "Supermarket",
    outcome: { belowZero: 0, budgetOver: 0, fromInvested: 0 },
  },
  component: SpendOutcomeNote,
  title: "Ledgers/SpendOutcomeNote",
};

export default meta;
type Story = StoryObj<typeof SpendOutcomeNote>;

export const BudgetOver: Story = {
  args: { outcome: { belowZero: 0, budgetOver: 150, fromInvested: 0 } },
};

/** Its Budget repeats faster than monthly (#1307). */
export const BudgetPeriodOver: Story = {
  args: {
    budgetNextOn: "2027-01-11",
    outcome: { belowZero: 0, budgetOver: 36, fromInvested: 0 },
  },
};

export const FromInvested: Story = {
  args: { outcome: { belowZero: 0, budgetOver: 0, fromInvested: 50 } },
};

export const BelowZero: Story = {
  args: { outcome: { belowZero: 40, budgetOver: 0, fromInvested: 50 } },
};

export const BelowZeroAndBudgetOver: Story = {
  args: { outcome: { belowZero: 40, budgetOver: 150, fromInvested: 50 } },
};
