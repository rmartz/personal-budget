import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { AlreadySavedField } from "@/components/savings-goals/AlreadySavedField/AlreadySavedField";
import { ALREADY_SAVED_FIELD_COPY } from "@/components/savings-goals/AlreadySavedField/AlreadySavedField.copy";

const meta: Meta<typeof AlreadySavedField> = {
  component: AlreadySavedField,
  title: "SavingsGoals/AlreadySavedField",
  args: {
    id: "already-saved",
    amount: undefined,
    freeMoney: 1200,
    onAmountChange: () => undefined,
  },
};

export default meta;
type Story = StoryObj<typeof AlreadySavedField>;

export const Empty: Story = {};

export const Entered: Story = { args: { amount: 500 } };

export const OverFreeMoney: Story = {
  args: {
    amount: 1500,
    error: ALREADY_SAVED_FIELD_COPY.overFreeError("$1,200.00"),
  },
};

export const NoFreeMoney: Story = { args: { freeMoney: 0 } };
