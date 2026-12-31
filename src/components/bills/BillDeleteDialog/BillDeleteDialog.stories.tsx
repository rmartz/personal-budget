import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { BillDeleteDialog } from "@/components/bills/BillDeleteDialog";

const meta: Meta<typeof BillDeleteDialog> = {
  args: { onConfirm: fn(), onOpenChange: fn(), open: true },
  component: BillDeleteDialog,
  title: "Bills/BillDeleteDialog",
};

export default meta;
type Story = StoryObj<typeof BillDeleteDialog>;

export const Default: Story = {};
