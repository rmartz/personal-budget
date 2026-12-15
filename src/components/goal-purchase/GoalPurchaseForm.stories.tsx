import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { GoalPurchaseForm } from "./GoalPurchaseForm";

const meta: Meta<typeof GoalPurchaseForm> = {
  component: GoalPurchaseForm,
  title: "GoalPurchase/GoalPurchaseForm",
};

export default meta;
type Story = StoryObj<typeof GoalPurchaseForm>;

export const Default: Story = {
  args: {
    ledgerName: "Primary",
    defaultAmount: 1500,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onSubmit: () => {},
  },
};

export const HighValueGoal: Story = {
  args: {
    ledgerName: "Tech Fund",
    defaultAmount: 25000,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onSubmit: () => {},
  },
};

export const AfterAPurchase: Story = {
  args: {
    ledgerName: "Travel",
    defaultAmount: 640,
    startBlank: true,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onSubmit: () => {},
  },
};

export const NothingLeftToSpend: Story = {
  args: {
    ledgerName: "Travel",
    defaultAmount: 0,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onSubmit: () => {},
  },
};
