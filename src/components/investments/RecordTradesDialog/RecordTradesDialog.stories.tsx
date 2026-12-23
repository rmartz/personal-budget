import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { RecordTradesDialog } from "@/components/investments/RecordTradesDialog/RecordTradesDialog";
import { RECORD_TRADES_DIALOG_COPY } from "@/components/investments/RecordTradesDialog/RecordTradesDialog.copy";

const meta: Meta<typeof RecordTradesDialog> = {
  title: "Investments/RecordTradesDialog",
  component: RecordTradesDialog,
};

export default meta;

type Story = StoryObj<typeof RecordTradesDialog>;

const holdings = [
  { id: "bonds", name: "Bonds" },
  { id: "stocks", name: "US Stocks" },
  { id: "intl", name: "International" },
];

/** Started from a recommended sale of two of the three holdings. */
export const PrefilledSale: Story = {
  args: {
    holdings,
    initialRows: [
      { amount: 2786, holdingId: "bonds", kind: "sell" },
      { amount: 1179, holdingId: "stocks", kind: "sell" },
    ],
    onClose: () => undefined,
    onSubmit: () => Promise.resolve(),
    recommendedAmount: -3965,
    today: "2026-12-22",
  },
  play: async () => {
    const body = within(document.body);
    await expect(
      await body.findByText(RECORD_TRADES_DIALOG_COPY.prefilledHint),
    ).toBeVisible();
  },
};

/** Nothing recommended this month: no rows, only the way to add one. */
export const NothingRecommended: Story = {
  args: {
    ...PrefilledSale.args,
    initialRows: [],
    recommendedAmount: undefined,
  },
};

/** A sale and a buy together: each shown apart, then the net, here a sale. */
export const MixedTrades: Story = {
  args: {
    ...PrefilledSale.args,
    initialRows: [
      { amount: 2786, holdingId: "bonds", kind: "sell" },
      { amount: 500, holdingId: "stocks", kind: "buy" },
    ],
  },
  play: async () => {
    const body = within(document.body);
    await expect(
      await body.findByText(
        RECORD_TRADES_DIALOG_COPY.netSell({ amount: "$2,286.00" }),
      ),
    ).toBeVisible();
  },
};

/** Every holding already has a row, so there is nothing left to add. */
export const EveryHoldingShown: Story = {
  args: {
    ...PrefilledSale.args,
    initialRows: [
      { amount: 2786, holdingId: "bonds", kind: "sell" },
      { amount: 1179, holdingId: "stocks", kind: "sell" },
      { amount: 400, holdingId: "intl", kind: "sell" },
    ],
  },
  play: async () => {
    const body = within(document.body);
    await body.findByText(RECORD_TRADES_DIALOG_COPY.prefilledHint);
    await expect(
      body.queryByLabelText(RECORD_TRADES_DIALOG_COPY.addHoldingLabel),
    ).toBeNull();
  },
};
