import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import {
  ADVANCED_LEDGER_OPTIONS_COPY,
  AdvancedLedgerOptions,
} from "@/components/ledgers/AdvancedLedgerOptions";

const meta: Meta<typeof AdvancedLedgerOptions> = {
  component: AdvancedLedgerOptions,
  title: "Ledgers/AdvancedLedgerOptions",
  args: { onNewLedger: fn() },
};

export default meta;
type Story = StoryObj<typeof AdvancedLedgerOptions>;

export const Collapsed: Story = {};

export const Expanded: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText(ADVANCED_LEDGER_OPTIONS_COPY.title));
  },
};
