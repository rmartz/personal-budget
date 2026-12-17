import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { CurrencyInput } from "@/components/currency-input/CurrencyInput";

const meta: Meta<typeof CurrencyInput> = {
  args: { "aria-label": "Amount", className: "w-36 text-right", step: "0.01" },
  component: CurrencyInput,
  title: "CurrencyInput",
};

export default meta;
type Story = StoryObj<typeof CurrencyInput>;

export const Empty: Story = {};

export const Typed: Story = { args: { defaultValue: "1250.75" } };

export const Placeholder: Story = { args: { placeholder: "1,200.00" } };
