import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { GoalEta } from "@/components/goals/GoalEta";

const meta: Meta<typeof GoalEta> = {
  component: GoalEta,
  title: "Goals/GoalEta",
};

export default meta;
type Story = StoryObj<typeof GoalEta>;

export const WithDate: Story = {
  args: { eta: { kind: "eta", date: new Date(2027, 2, 1) } },
};

/** The budgets take every deposit, so no rate is left for goals. */
export const NoRate: Story = {
  args: { eta: { kind: "no-rate" } },
};

export const NoHistory: Story = {
  args: { eta: { kind: "no-history" } },
};
