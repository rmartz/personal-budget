import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { GOAL_PURCHASE_FORM_COPY } from "@/components/goal-purchase/copy";
import { PurchaseAmountField } from "@/components/goal-purchase/PurchaseAmountField";

const meta: Meta<typeof PurchaseAmountField> = {
  args: { cashBalance: 1100, investmentBalance: 500, onChange: fn() },
  component: PurchaseAmountField,
  title: "GoalPurchase/PurchaseAmountField",
};

export default meta;
type Story = StoryObj<typeof PurchaseAmountField>;

export const WithinCash: Story = { args: { value: "400" } };

/** Past its cash, the Ledger's Investments cover the rest: a neutral note. */
export const DrawsOnInvestments: Story = { args: { value: "1400" } };

/** Past cash and Investments: the one warning. */
export const BelowZero: Story = { args: { value: "2600" } };

export const Invalid: Story = {
  args: { error: GOAL_PURCHASE_FORM_COPY.amountError, value: "" },
};
