import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent } from "storybook/test";

import { DeleteHistoryEntryDialog } from "@/components/investments/DeleteHistoryEntryDialog/DeleteHistoryEntryDialog";
import { DELETE_HISTORY_ENTRY_DIALOG_COPY as COPY } from "@/components/investments/DeleteHistoryEntryDialog/DeleteHistoryEntryDialog.copy";
import {
  makeHoldingValue,
  makeInvestmentTrade,
} from "@/lib/investment-trades/fixtures";

const meta: Meta<typeof DeleteHistoryEntryDialog> = {
  args: {
    event: { kind: "trade", trade: makeInvestmentTrade() },
    holdingName: "US Stocks",
    onClose: () => undefined,
    onConfirm: () => Promise.resolve(),
  },
  component: DeleteHistoryEntryDialog,
  title: "Investments/DeleteHistoryEntryDialog",
};

export default meta;
type Story = StoryObj<typeof DeleteHistoryEntryDialog>;

async function confirmDelete() {
  await userEvent.click(
    await screen.findByRole("button", { name: COPY.confirmButton }),
  );
}

export const Purchase: Story = {};

export const Sale: Story = {
  args: {
    event: { kind: "trade", trade: makeInvestmentTrade({ kind: "sell" }) },
  },
};

export const EnteredValue: Story = {
  args: { event: { entry: makeHoldingValue(), kind: "value" } },
};

export const Deleting: Story = {
  args: { onConfirm: () => new Promise(() => undefined) },
  play: async () => {
    await confirmDelete();
    await expect(await screen.findByText(COPY.deletingButton)).toBeVisible();
  },
};

export const DeleteFailed: Story = {
  args: { onConfirm: () => Promise.reject(new Error("denied")) },
  play: async () => {
    await confirmDelete();
    await expect(await screen.findByText(COPY.deleteTradeError)).toBeVisible();
  },
};
