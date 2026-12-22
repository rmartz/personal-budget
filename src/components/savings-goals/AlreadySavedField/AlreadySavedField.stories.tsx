import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { AlreadySavedField } from "@/components/savings-goals/AlreadySavedField/AlreadySavedField";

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

export const OverFreeMoney: Story = { args: { amount: 1500 } };

/** Nothing free: the hint says so in words, not as "Up to $0.00". */
export const NothingFree: Story = { args: { freeMoney: 0 } };

export const NoFreeMoney: Story = { args: { amount: 300, freeMoney: 0 } };
