import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { SavingsGoalActionsMenu } from "@/components/savings-goals/SavingsGoalActionsMenu";

const meta: Meta<typeof SavingsGoalActionsMenu> = {
  component: SavingsGoalActionsMenu,
  title: "Savings Goals/SavingsGoalActionsMenu",
  args: {
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDeleteMenuClick: () => {},
    open: true,
  },
};

export default meta;
type Story = StoryObj<typeof SavingsGoalActionsMenu>;

/** The open menu: rows reorder by dragging, so it holds just Delete. */
export const Open: Story = {};

export const Closed: Story = { args: { open: undefined } };
