import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

function makeTransaction(
  id: string,
  date: string,
  type: BudgetLedgerTransactionType,
  amount: number,
  description: string,
): BudgetLedgerTransaction {
  return {
    id,
    ledgerId: "ledger-1",
    type,
    date,
    amount,
    description,
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    order: "V",
  };
}

const { Deposit, Expense } = BudgetLedgerTransactionType;

/**
 * Transactions dated after today (#1157): listed as Scheduled, they count in
 * balances and funding only from their date.
 */
const meta: Meta<typeof LedgerTransactionListView> = {
  component: LedgerTransactionListView,
  title: "Ledgers/LedgerTransactionList/Scheduled",
  args: {
    ledgerName: "Everyday Spending",
    isLoading: false,
    onAddExpense: () => undefined,
    onDeleteTransaction: () => undefined,
    onEditTransaction: () => undefined,
    postedThrough: "2026-12-28",
    transactions: [
      makeTransaction("tx-1", "2026-12-01", Deposit, 2000, "December pay"),
      makeTransaction("tx-2", "2026-12-12", Expense, 140, "Groceries"),
      makeTransaction("tx-3", "2027-01-01", Deposit, 2000, "January pay"),
      makeTransaction("tx-4", "2027-01-03", Expense, 900, "Rent"),
    ],
  },
};

export default meta;
type Story = StoryObj<typeof LedgerTransactionListView>;

/** January's pay and rent, entered in December, are marked Scheduled. */
export const WithScheduled: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // Each row has a mark for a wide card and one for a narrow card (#1207):
    // only one of them shows.
    await expect(
      canvas
        .getAllByText(LEDGER_TRANSACTION_LIST_COPY.scheduledBadge)
        .filter((badge) => badge.checkVisibility()),
    ).toHaveLength(2);
  },
};
