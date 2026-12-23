import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { HoldingDetailView } from "@/components/investments/HoldingDetailView/HoldingDetailView";
import { HOLDING_DETAIL_VIEW_COPY } from "@/components/investments/HoldingDetailView/HoldingDetailView.copy";
import {
  makeHoldingValue,
  makeInvestmentTrade,
} from "@/lib/investment-trades/fixtures";
import { holdingHistory } from "@/lib/investment-trades/holding-history";
import { makeInvestmentAccount } from "@/lib/reconciliation/fixtures";

const meta: Meta<typeof HoldingDetailView> = {
  title: "Investments/HoldingDetailView",
  component: HoldingDetailView,
};

export default meta;

type Story = StoryObj<typeof HoldingDetailView>;

const holding = makeInvestmentAccount();

const history = holdingHistory(
  holding.id,
  [
    makeHoldingValue({ date: "2026-11-01", id: "v1", value: 9600 }),
    makeHoldingValue({ date: "2026-12-01", id: "v2", value: 10000 }),
  ],
  [
    makeInvestmentTrade({ amount: 400, date: "2026-11-15", id: "t1" }),
    makeInvestmentTrade({ amount: 500, date: "2026-12-10", id: "t2" }),
    makeInvestmentTrade({
      amount: 150,
      date: "2026-12-18",
      id: "t3",
      kind: "sell",
    }),
  ],
);

const handlers = {
  onDeleteTrade: () => undefined,
  onDeleteValue: () => undefined,
  onEditTrade: () => undefined,
  onRecordValue: () => undefined,
};

/** Estimated from December's value and the trades since. */
export const Estimated: Story = {
  args: {
    ...handlers,
    currentValue: { amount: 10350, since: "2026-12-01" },
    history,
    holding,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText(HOLDING_DETAIL_VIEW_COPY.historyHeading),
    ).toBeVisible();
  },
};

/** This month's balance is entered, so it shows as entered. */
export const Entered: Story = {
  args: { ...Estimated.args, currentValue: { amount: 10420 } },
};

/** A new holding, with nothing entered yet. */
export const Empty: Story = {
  args: { ...handlers, currentValue: undefined, history: [], holding },
};

export const NotFound: Story = {
  args: { ...handlers, currentValue: undefined, history: [] },
};

export const Loading: Story = {
  args: { ...NotFound.args, isLoading: true },
};
