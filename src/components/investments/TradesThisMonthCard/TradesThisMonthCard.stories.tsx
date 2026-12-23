import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { TradesThisMonthCard } from "@/components/investments/TradesThisMonthCard/TradesThisMonthCard";
import { TRADES_THIS_MONTH_CARD_COPY } from "@/components/investments/TradesThisMonthCard/TradesThisMonthCard.copy";

const meta: Meta<typeof TradesThisMonthCard> = {
  title: "Investments/TradesThisMonthCard",
  component: TradesThisMonthCard,
};

export default meta;

type Story = StoryObj<typeof TradesThisMonthCard>;

const holdingNames = new Map([
  ["bonds", "Bonds"],
  ["stocks", "US Stocks"],
]);

export const WithTrades: Story = {
  args: {
    holdingNames,
    onDelete: () => undefined,
    trades: [
      {
        amount: 2786,
        createdAt: new Date("2026-12-22T15:00:00.000Z"),
        date: "2026-12-22",
        holdingId: "bonds",
        id: "trade-2",
        kind: "sell",
      },
      {
        amount: 300,
        createdAt: new Date("2026-12-03T15:00:00.000Z"),
        date: "2026-12-03",
        holdingId: "stocks",
        id: "trade-1",
        kind: "buy",
      },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(
        TRADES_THIS_MONTH_CARD_COPY.sold({ holding: "Bonds" }),
      ),
    ).toBeVisible();
  },
};

export const Empty: Story = {
  args: { ...WithTrades.args, trades: [] },
};

export const DeleteFailed: Story = {
  args: {
    ...WithTrades.args,
    deleteError: TRADES_THIS_MONTH_CARD_COPY.deleteError,
  },
};
