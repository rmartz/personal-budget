import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import {
  GOAL_PICKER_FIELD_COPY,
  GoalPickerField,
  type GoalPickerOption,
} from "@/components/ledger-transactions/GoalPickerField";

const options: GoalPickerOption[] = [
  {
    id: "eating-out",
    name: "Eating Out",
    kind: "budget",
    createdAt: "2026-01-01",
  },
  { id: "trip", name: "Trip", kind: "goal", createdAt: "2026-01-01" },
  { id: "clothes", name: "Clothes", kind: "budget", createdAt: "2026-03-15" },
];

const meta = {
  title: "Ledger Transactions/GoalPickerField",
  component: GoalPickerField,
  args: {
    label: "From budget",
    options,
    kinds: ["budget"],
    value: "",
    date: "2026-03-20",
    checksStartDay: true,
    onChange: fn(),
  },
} satisfies Meta<typeof GoalPickerField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NonePicked: Story = {};

export const Picked: Story = { args: { value: "eating-out" } };

export const DatedBeforeItBegan: Story = {
  args: { value: "clothes", date: "2026-03-01" },
};

export const BudgetsAndGoals: Story = {
  args: { label: "For", kinds: ["budget", "goal"], checksStartDay: false },
};

export const Locked: Story = {
  args: {
    value: "eating-out",
    disabled: true,
    hint: GOAL_PICKER_FIELD_COPY.earmarkFrozenHint("Mar 15, 2026"),
  },
};
