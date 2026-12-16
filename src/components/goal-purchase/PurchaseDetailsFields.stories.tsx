import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { PurchaseDetailsFields } from "@/components/goal-purchase/PurchaseDetailsFields";

const meta: Meta<typeof PurchaseDetailsFields> = {
  component: PurchaseDetailsFields,
  title: "GoalPurchase/PurchaseDetailsFields",
  args: {
    date: "2026-02-21",
    dateError: undefined,
    description: "Front row",
    notes: "Gate B",
    onDateChange: fn(),
    onDescriptionChange: fn(),
    onNotesChange: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof PurchaseDetailsFields>;

export const Default: Story = {};

export const DateError: Story = {
  args: { date: "", dateError: "Pick the day you bought it." },
};
