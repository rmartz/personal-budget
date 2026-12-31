import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { DateInput } from "@/components/date-input/DateInput";

const meta = {
  title: "Forms/DateInput",
  component: DateInput,
  args: {
    "aria-label": "Due date",
    onChange: fn(),
    placeholder: "Select due date",
    value: "",
  },
} satisfies Meta<typeof DateInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const Filled: Story = { args: { value: "2027-03-03" } };

export const Invalid: Story = { args: { "aria-invalid": true } };
