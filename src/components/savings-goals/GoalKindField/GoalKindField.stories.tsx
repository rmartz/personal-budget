import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { GoalKindField } from "@/components/savings-goals/GoalKindField";

const meta: Meta<typeof GoalKindField> = {
  component: GoalKindField,
  title: "Savings Goals/GoalKindField",
  args: {
    value: "single",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onChange: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof GoalKindField>;

export const OnePurchase: Story = {};

export const SeveralPurchases: Story = { args: { value: "multi" } };

/** Saving the kind: the toggle waits. */
export const Saving: Story = { args: { saving: true } };
