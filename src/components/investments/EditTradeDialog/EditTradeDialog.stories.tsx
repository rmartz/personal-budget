import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { EditTradeDialog } from "@/components/investments/EditTradeDialog/EditTradeDialog";
import { EDIT_TRADE_DIALOG_COPY } from "@/components/investments/EditTradeDialog/EditTradeDialog.copy";
import { makeInvestmentTrade } from "@/lib/investment-trades/fixtures";

const meta: Meta<typeof EditTradeDialog> = {
  title: "Investments/EditTradeDialog",
  component: EditTradeDialog,
};

export default meta;

type Story = StoryObj<typeof EditTradeDialog>;

/** Opens with the trade as recorded. */
export const Buy: Story = {
  args: {
    holdingName: "US Stocks",
    onClose: () => undefined,
    onSubmit: () => Promise.resolve(),
    trade: makeInvestmentTrade(),
  },
  play: async () => {
    const body = within(document.body);
    await expect(
      await body.findByText(EDIT_TRADE_DIALOG_COPY.title),
    ).toBeVisible();
  },
};

export const Sale: Story = {
  args: {
    ...Buy.args,
    trade: makeInvestmentTrade({ amount: 1250.5, kind: "sell" }),
  },
};
