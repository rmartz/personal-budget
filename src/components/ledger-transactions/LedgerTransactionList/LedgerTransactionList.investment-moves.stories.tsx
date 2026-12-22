import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

/**
 * Moves between the ledger's cash and its investments (#1137): each says
 * which way it went and how much, and leaves the running balance alone.
 */
const meta: Meta<typeof LedgerTransactionListView> = {
  component: LedgerTransactionListView,
  title: "Ledgers/LedgerTransactionList/Investment Moves",
  args: {
    // Every transaction here has posted.
    postedThrough: "2099-12-31",
    isLoading: false,
    ledgerName: "Emergency Fund",
    onAddExpense: () => undefined,
    onDeleteTransaction: () => undefined,
    onEditTransaction: () => undefined,
  },
};

export default meta;
type Story = StoryObj<typeof LedgerTransactionListView>;

const base = {
  createdAt: new Date("2026-12-01T12:00:00.000Z"),
  ledgerId: "ledger-1",
  order: "V",
  type: BudgetLedgerTransactionType.Deposit,
};

export const BothWays: Story = {
  args: {
    transactions: [
      {
        ...base,
        amount: 3000,
        date: "2026-12-01",
        description: "Starting balance",
        id: "start",
        kind: "startingBalance",
      },
      {
        ...base,
        amount: 0,
        date: "2026-12-05",
        description: "Moved to investments",
        id: "move-in",
        investedChange: 1500,
        kind: "investmentMove",
      },
      {
        ...base,
        amount: 0,
        date: "2026-12-18",
        description: "Moved to cash",
        id: "move-out",
        investedChange: -400,
        kind: "investmentMove",
      },
    ],
  },
};
