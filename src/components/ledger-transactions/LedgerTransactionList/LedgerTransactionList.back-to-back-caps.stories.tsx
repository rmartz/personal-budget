import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

function makeDeposit(
  id: string,
  date: string,
  amount: number,
  description: string,
): BudgetLedgerTransaction {
  return {
    id,
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Deposit,
    date,
    amount,
    description,
    createdAt: new Date("2026-12-01T12:00:00.000Z"),
    order: "V",
  };
}

/**
 * A savings Ledger whose cash cap was changed twice in a month with nothing
 * between: the history shows only the latest change. With touch emulated
 * (no hover), the actions column stays: the Starting balance row's actions
 * cell then takes the row's tint, and in Safari every row's line runs across
 * that column.
 */
const meta: Meta<typeof LedgerTransactionListView> = {
  component: LedgerTransactionListView,
  title: "Ledgers/LedgerTransactionList/Back-to-back Cap Changes",
  args: {
    postedThrough: "2026-12-25",
    ledgerName: "Savings",
    isLoading: false,
    onAddExpense: () => undefined,
    onDeleteTransaction: () => undefined,
    openingCashCap: { cashCap: 60_000, day: "2026-12-22" },
    cashCapChanges: [
      {
        day: "2026-12-23",
        kind: "changed",
        cashCap: 80_000,
        previousCashCap: 60_000,
      },
      {
        day: "2026-12-25",
        kind: "changed",
        cashCap: 100_000,
        previousCashCap: 80_000,
      },
    ],
    transactions: [
      {
        ...makeDeposit("tx-0", "2026-12-22", 91_152.9, "Starting balance"),
        kind: "startingBalance",
        order: "M",
      },
      makeDeposit("tx-1", "2027-01-01", 3000, "Monthly deposit"),
    ],
  },
};

export default meta;
type Story = StoryObj<typeof LedgerTransactionListView>;

export const Wide: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText(
        LEDGER_TRANSACTION_LIST_COPY.cashCapChanged("$100,000.00"),
      ),
    ).toBeVisible();
    await expect(
      canvas.queryByText(
        LEDGER_TRANSACTION_LIST_COPY.cashCapChanged("$80,000.00"),
      ),
    ).toBeNull();
  },
};

/** A phone's width, as in the report: the rows stack. */
export const Narrow: Story = {
  ...Wide,
  decorators: [
    (Story) => (
      <div className="w-[360px]">
        <Story />
      </div>
    ),
  ],
};
