import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { HoldingValueDialog } from "@/components/investments/HoldingValueDialog/HoldingValueDialog";
import { HOLDING_VALUE_DIALOG_COPY } from "@/components/investments/HoldingValueDialog/HoldingValueDialog.copy";

const meta: Meta<typeof HoldingValueDialog> = {
  title: "Investments/HoldingValueDialog",
  component: HoldingValueDialog,
};

export default meta;

type Story = StoryObj<typeof HoldingValueDialog>;

/** Opens on today, with the value still to enter. */
export const Default: Story = {
  args: {
    holdingName: "US Stocks",
    onClose: () => undefined,
    onSubmit: () => Promise.resolve(),
    today: "2026-12-22",
  },
  play: async () => {
    const body = within(document.body);
    await expect(
      await body.findByText(HOLDING_VALUE_DIALOG_COPY.title),
    ).toBeVisible();
  },
};

/** Saving fails, so the dialog stays open and says so. */
export const SaveFails: Story = {
  args: {
    ...Default.args,
    onSubmit: () => Promise.reject(new Error("offline")),
  },
};
