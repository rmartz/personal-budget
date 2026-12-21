import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import { TargetCashCapWarning } from "@/components/savings-goals/TargetCashCapWarning";

const meta: Meta<typeof GoalFormField> = {
  component: GoalFormField,
  title: "Savings Goals/GoalFormField",
  args: {
    id: "goal-target",
    label: "Target Amount",
    type: "number",
    value: "3000",
    error: undefined,
    onValueChange: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof GoalFormField>;

export const Default: Story = {};

export const WithError: Story = {
  args: { value: "", error: "Target amount must be a positive number." },
};

/** Something shown beside the label: here, the cash-cap warning. */
export const WithLabelAddon: Story = {
  args: {
    "aria-describedby": "goal-target-cash-cap",
    labelAddon: (
      <TargetCashCapWarning
        cashCap={1000}
        id="goal-target-cash-cap"
        targetAmount="3000"
      />
    ),
  },
};
