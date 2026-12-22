import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { StartingBalanceFields } from "@/components/ledgers/StartingBalanceFields/StartingBalanceFields";

const meta: Meta<typeof StartingBalanceFields> = {
  args: {
    cash: undefined,
    disabled: false,
    hint: "Money already set aside for this ledger, as cash and already invested.",
    idPrefix: "story",
    invested: undefined,
    onCashChange: fn(),
    onInvestedChange: fn(),
  },
  component: StartingBalanceFields,
  decorators: [
    (Story) => (
      <div className="w-96">
        <Story />
      </div>
    ),
  ],
  title: "Ledgers/StartingBalanceFields",
};

export default meta;
type Story = StoryObj<typeof StartingBalanceFields>;

export const Empty: Story = {};

export const Filled: Story = { args: { cash: 500, invested: 2000 } };

export const Disabled: Story = {
  args: { cash: 500, disabled: true, invested: 2000 },
};
