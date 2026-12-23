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

/** Started from a recommended sale split across two holdings. */
export const PrefilledSale: Story = {
  args: {
    holdings,
    initialRows: [
      { amount: 2786, holdingId: "bonds", kind: "sell" },
      { amount: 1179, holdingId: "stocks", kind: "sell" },
      { holdingId: "intl", kind: "sell" },
    ],
    isPrefilled: true,
    onClose: () => undefined,
    onSubmit: () => Promise.resolve(),
    today: "2026-12-22",
  },
  play: async () => {
    const body = within(document.body);
    await expect(
      await body.findByText(RECORD_TRADES_DIALOG_COPY.prefilledHint),
    ).toBeVisible();
  },
};

/** Nothing recommended this month: every row starts blank. */
export const Blank: Story = {
  args: {
    ...PrefilledSale.args,
    initialRows: holdings.map(({ id }) => ({ holdingId: id, kind: "buy" })),
    isPrefilled: false,
  },
};
