import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

import { LedgerTransactionListView } from "./LedgerTransactionList";

const meta: Meta<typeof LedgerTransactionListView> = {
  component: LedgerTransactionListView,
  title: "Ledgers/LedgerTransactionList",
  args: {
    ledgerName: "Everyday Spending",
    onAddExpense: () => undefined,
    onDeleteTransaction: () => undefined,
  },
};

export default meta;
type Story = StoryObj<typeof LedgerTransactionListView>;

export const Empty: Story = {
  args: {
    transactions: [],
    isLoading: false,
  },
};

export const Loading: Story = {
  args: {
    transactions: [],
    isLoading: true,
  },
};

export const Populated: Story = {
  args: {
    isLoading: false,
    transactions: [
      {
        id: "tx-1",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Deposit,
        date: "2024-01-01",
        amount: 2500,
        description: "January paycheck",
        createdAt: new Date("2026-01-01T12:00:00.000Z"),
        order: "V",
      },
      {
        id: "tx-2",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Expense,
        date: "2024-01-05",
        amount: 120.5,
        description: "Grocery run",
        createdAt: new Date("2026-01-01T12:00:00.000Z"),
        order: "V",
      },
      {
        id: "tx-3",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Expense,
        date: "2024-01-10",
        amount: 850,
        description: "Rent",
        createdAt: new Date("2026-01-01T12:00:00.000Z"),
        order: "V",
      },
      {
        id: "tx-4",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Deposit,
        date: "2024-01-15",
        amount: 200,
        description: "Side project income",
        createdAt: new Date("2026-01-01T12:00:00.000Z"),
        order: "V",
      },
    ],
  },
};

export const Overspent: Story = {
  args: {
    isLoading: false,
    transactions: [
      {
        id: "tx-1",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Expense,
        date: "2024-01-05",
        amount: 25,
        description: "Groceries",
        createdAt: new Date("2024-01-05T12:00:00.000Z"),
        order: "V",
      },
      {
        id: "tx-2",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Deposit,
        date: "2024-01-06",
        amount: 100,
        description: "Paycheck",
        createdAt: new Date("2024-01-06T12:00:00.000Z"),
        order: "V",
      },
    ],
  },
};
