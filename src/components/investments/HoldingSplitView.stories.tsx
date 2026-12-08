import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { HoldingSplitView } from "./HoldingSplitView";
import { makeHoldingSplitRow } from "./test-fixtures";

const meta: Meta<typeof HoldingSplitView> = {
  component: HoldingSplitView,
  title: "Investments/HoldingSplitView",
};

export default meta;
type Story = StoryObj<typeof HoldingSplitView>;

export const WithBuy: Story = {
  args: {
    rows: [
      makeHoldingSplitRow({ amount: 240 }),
      makeHoldingSplitRow({
        accountId: "acct-bonds",
        accountName: "Bonds (BND)",
        amount: 90,
      }),
    ],
  },
};

export const NoBuy: Story = {
  args: { rows: [] },
};

export const NeedsBalances: Story = {
  args: { rows: undefined },
};
