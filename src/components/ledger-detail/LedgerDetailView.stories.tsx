import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LedgerDetailView } from "@/components/ledger-detail/LedgerDetailView";
import {
  ledgerDetailStoryArgs,
  mockLedger,
  mockTransactions,
} from "@/components/ledger-detail/LedgerDetailView-stories/fixtures";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

// The stories at phone, tablet and desktop widths are in LedgerDetailView.layout.stories.tsx,
// and the narrowest wide tables in LedgerDetailView.narrowest-wide.stories.tsx.
const meta: Meta<typeof LedgerDetailView> = {
  title: "Ledgers/LedgerDetailView",
  component: LedgerDetailView,
  parameters: { layout: "fullscreen" },
  args: ledgerDetailStoryArgs,
};

export default meta;
type Story = StoryObj<typeof LedgerDetailView>;

export const Default: Story = {};

export const NoCashCap: Story = {
  args: {
    ledger: { ...mockLedger, cashCap: undefined },
  },
};

export const EmptyState: Story = {
  args: {
    transactions: [],
    savingsGoals: [],
  },
};

export const WithoutSplit: Story = {
  args: {
    ledger: { ...mockLedger, cashCap: undefined, investmentBalance: 0 },
  },
};

export const NewLedger: Story = {
  args: {
    ledger: {
      id: "ledger-1",
      name: "Everyday Spending",
      cashBalance: 0,
      investmentBalance: 0,
    },
    transactions: [],
    savingsGoals: [],
  },
};

export const LoadError: Story = {
  args: {
    ledger: undefined,
    transactions: [],
    savingsGoals: [],
    ledgerState: "error",
    transactionsState: "error",
    goalsState: "error",
  },
};

export const Loading: Story = {
  args: {
    ledger: undefined,
    transactions: [],
    savingsGoals: [],
    ledgerState: "loading",
    transactionsState: "loading",
    goalsState: "loading",
  },
};

/**
 * A deposit dated after today (#1157): it is listed as Scheduled, left out of
 * the balance, and what it will add shows under the total.
 */
export const WithScheduled: Story = {
  args: {
    postedThrough: "2026-05-20",
    scheduledChange: 2000,
    transactions: [
      ...mockTransactions,
      {
        id: "tx-scheduled",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Deposit,
        date: "2026-06-01",
        amount: 2000,
        description: "June paycheck",
        createdAt: new Date("2026-05-20T12:00:00.000Z"),
        order: "V",
      },
    ],
  },
};
