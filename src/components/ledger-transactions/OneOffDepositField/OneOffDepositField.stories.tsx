import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { OneOffDepositField } from "@/components/ledger-transactions/OneOffDepositField";

const meta = {
  component: OneOffDepositField,
  args: { onCheckedChange: fn() },
} satisfies Meta<typeof OneOffDepositField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unchecked: Story = {
  args: { checked: false },
};

export const Checked: Story = {
  args: { checked: true },
};
