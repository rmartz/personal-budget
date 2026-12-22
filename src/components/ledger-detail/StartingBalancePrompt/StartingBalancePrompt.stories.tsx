import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { StartingBalancePrompt } from "@/components/ledger-detail/StartingBalancePrompt/StartingBalancePrompt";
import type { Ledger } from "@/lib/types";

const ledger: Ledger = {
  id: "general",
  name: "General",
  cashBalance: 0,
  investmentBalance: 0,
  createdOn: "2026-12-01",
};

const meta: Meta<typeof StartingBalancePrompt> = {
  component: StartingBalancePrompt,
  title: "LedgerDetail/StartingBalancePrompt",
  args: {
    ledger,
    isEmpty: true,
    onLoadStarting: () => Promise.resolve({ cash: 0, invested: 0 }),
    onSaveLedger: () => Promise.resolve(),
  },
};

export default meta;
type Story = StoryObj<typeof StartingBalancePrompt>;

/** A new, empty ledger in the month it was created. */
export const Shown: Story = {};

/** Hidden: the ledger has a starting balance or another transaction. */
export const HasTransactions: Story = { args: { isEmpty: false } };

/** Hidden: the month the ledger was created in has closed. */
export const MonthClosed: Story = {
  args: { onLoadStarting: () => Promise.resolve(undefined) },
};
