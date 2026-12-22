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
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    order: "V",
  };
}

/** The transaction history with its cash cap changes, one row each. */
const meta: Meta<typeof LedgerTransactionListView> = {
  component: LedgerTransactionListView,
  title: "Ledgers/LedgerTransactionList/Cash Cap Changes",
  args: {
    // Every transaction here has posted.
    postedThrough: "2099-12-31",
    ledgerName: "Car Maintenance",
    isLoading: false,
    onAddExpense: () => undefined,
    onDeleteTransaction: () => undefined,
    transactions: [
      makeDeposit("tx-1", "2026-01-15", 300, "January savings"),
      makeDeposit("tx-2", "2026-02-01", 120, "February savings"),
      makeDeposit("tx-3", "2026-03-01", 120, "March savings"),
    ],
  },
};

export default meta;
type Story = StoryObj<typeof LedgerTransactionListView>;

/**
 * A raised cap, on a day with a deposit: the change sits below that day, the
 * last row of February, directly above January's marker. One line separates
 * the two tinted rows (#1069).
 */
export const CapChanged: Story = {
  args: {
    cashCapChanges: [
      {
        day: "2026-02-01",
        kind: "changed",
        cashCap: 2000,
        previousCashCap: 250,
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText(
        LEDGER_TRANSACTION_LIST_COPY.cashCapChanged("$2,000.00"),
      ),
    ).toBeVisible();
    const januaryMarker = canvas.getByText("January 2026").closest("tr");
    await expect(
      januaryMarker === null
        ? undefined
        : getComputedStyle(januaryMarker).borderTopWidth,
    ).toBe("1px");
  },
};

/** A cap added between deposits, and later removed. */
export const CapSetAndRemoved: Story = {
  args: {
    cashCapChanges: [
      { day: "2026-01-20", kind: "set", cashCap: 400 },
      { day: "2026-03-10", kind: "removed", previousCashCap: 400 },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText(LEDGER_TRANSACTION_LIST_COPY.cashCapSet("$400.00")),
    ).toBeVisible();
    await expect(
      canvas.getByText(LEDGER_TRANSACTION_LIST_COPY.cashCapRemoved),
    ).toBeVisible();
  },
};

/**
 * The cap the ledger started with is part of its Start of history row, and a
 * later change still has a row of its own (#1161).
 */
export const OpeningCapWithStartingBalance: Story = {
  args: {
    openingCashCap: { cashCap: 1000, day: "2026-01-01" },
    cashCapChanges: [
      {
        day: "2026-02-01",
        kind: "changed",
        cashCap: 2000,
        previousCashCap: 1000,
      },
    ],
    transactions: [
      {
        ...makeDeposit("tx-0", "2026-01-01", 500, "Starting balance"),
        kind: "startingBalance",
        order: "M",
      },
      makeDeposit("tx-1", "2026-01-15", 300, "January savings"),
      makeDeposit("tx-2", "2026-02-01", 120, "February savings"),
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(
        LEDGER_TRANSACTION_LIST_COPY.startingBalanceCashCap({
          cashCap: "$1,000.00",
        }),
      ),
    ).toBeTruthy();
  },
};

/** With no starting balance, the history opens with the cap (#1161). */
export const OpeningCapWithoutStartingBalance: Story = {
  args: {
    openingCashCap: { cashCap: 1000, day: "2026-01-10" },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(
        LEDGER_TRANSACTION_LIST_COPY.cashCapOpening({ cashCap: "$1,000.00" }),
      ),
    ).toBeTruthy();
  },
};

/** In a narrow column the change row still spans the scrolling table. */
export const Narrow: Story = {
  ...CapChanged,
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
};
