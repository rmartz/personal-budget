import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import { TargetCashCapWarning } from "@/components/savings-goals/TargetCashCapWarning";

const meta: Meta<typeof GoalFormField> = {
  component: GoalFormField,
  title: "Savings Goals/GoalFormField",
  args: {
    id: "goal-target",
    label: "Target amount",
    type: "number",
    value: "3000",
    error: undefined,
    onValueChange: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof GoalFormField>;

export const Default: Story = {};

export const Currency: Story = {
  args: { currency: true, label: "Target amount", value: "5000" },
};

/** An optional field: "(optional)" follows its label. */
export const Optional: Story = {
  args: { currency: true, label: "Cap", optional: true, value: "" },
};

/** A blank amount that counts as $0 shows a greyed 0.00. */
export const EmptyIsZero: Story = {
  args: {
    currency: true,
    emptyIsZero: true,
    label: "Already set aside",
    optional: true,
    value: "",
  },
};

/** An empty date says what to choose. */
export const EmptyDate: Story = {
  args: {
    label: "First due",
    placeholder: "Select due date",
    type: "date",
    value: "",
  },
};

export const WithError: Story = {
  args: { value: "", error: "Target amount must be a positive number." },
};

/** A note under the input: here, the cash-cap warning. */
export const WithNote: Story = {
  args: {
    "aria-describedby": "goal-target-cash-cap",
    note: (
      <TargetCashCapWarning
        id="goal-target-cash-cap"
        ledger={{ cashCap: 1000, name: "Vacation" }}
        targetAmount="3000"
      />
    ),
  },
};
