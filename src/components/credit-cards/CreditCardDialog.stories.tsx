import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { CreditCardDialog } from "./CreditCardDialog";

const meta: Meta<typeof CreditCardDialog> = {
  title: "CreditCards/CreditCardDialog",
  component: CreditCardDialog,
  args: {
    onOpenChange: () => undefined,
    onSubmit: () => Promise.resolve(),
    open: true,
  },
};

export default meta;

type Story = StoryObj<typeof CreditCardDialog>;

export const Add: Story = {};

export const Edit: Story = { args: { card: { id: "visa", name: "Visa" } } };
