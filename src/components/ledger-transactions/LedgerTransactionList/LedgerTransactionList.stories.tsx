import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

const meta: Meta<typeof LedgerTransactionListView> = {
  component: LedgerTransactionListView,
  title: "Ledgers/LedgerTransactionList",
  args: {
    // Every transaction here has posted.
    postedThrough: "2099-12-31",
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

/**
 * An expense larger than the balance and a same-day deposit that covers it:
 * the expense's row shows the passing negative total.
 */
export const SameDay: Story = {
  args: {
    isLoading: false,
    transactions: [
      {
        id: "tx-1",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Deposit,
        date: "2026-12-01",
        amount: 1000,
        description: "Paycheck",
        createdAt: new Date("2026-12-01T12:00:00.000Z"),
        order: "V",
      },
      {
        id: "tx-2",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Expense,
        date: "2026-12-02",
        amount: 1200,
        description: "Emergency repair",
        createdAt: new Date("2026-12-02T12:00:00.000Z"),
        order: "V",
      },
      {
        id: "tx-3",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Deposit,
        date: "2026-12-02",
        amount: 1200,
        description: "Cover the repair",
        createdAt: new Date("2026-12-02T12:05:00.000Z"),
        order: "l",
      },
    ],
  },
};

/** How many lines an element's text is laid out on. */
function lineCount(element: Element): number {
  const range = document.createRange();
  range.selectNodeContents(element);
  return new Set(
    Array.from(range.getClientRects(), (rect) => Math.round(rect.top)),
  ).size;
}

/**
 * A phone-width column: each row stacks (#1207), with its date and type under
 * the description and its balance under the amount. Nothing scrolls sideways,
 * and amounts and dates stay on one line.
 */
export const Narrow: Story = {
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
  args: {
    isLoading: false,
    transactions: [
      {
        id: "tx-1",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Expense,
        date: "2026-12-13",
        amount: 1500,
        description: "Transmission repair at the dealership",
        createdAt: new Date("2026-12-13T12:00:00.000Z"),
        order: "V",
      },
      {
        id: "tx-2",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Deposit,
        date: "2026-12-14",
        amount: 250,
        description: "Paycheck",
        createdAt: new Date("2026-12-14T12:00:00.000Z"),
        order: "V",
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const table = canvasElement.querySelector("table");
    const scroller = table?.parentElement;
    if (!table || !scroller) throw new Error("Expected a transaction table");
    await expect(scroller.scrollWidth).toBeLessThanOrEqual(
      scroller.clientWidth,
    );
    const rows = Array.from(table.querySelectorAll("tbody tr")).filter(
      (row) => row.querySelector("td") !== null,
    );
    await expect(rows).toHaveLength(2);
    for (const row of rows) {
      const cells = row.querySelectorAll("td:not([aria-hidden])");
      // Date, Type and Balance are hidden; the description and amount show.
      await expect(
        [0, 1, 4].map((index) => cells[index]?.checkVisibility()),
      ).toEqual([false, false, false]);
      const amount = cells[3]?.firstElementChild;
      const meta = row.querySelector("[data-narrow-meta] > span");
      const balance = row.querySelector("[data-narrow-balance]");
      if (!amount || !meta || !balance)
        throw new Error("Expected a stacked row");
      await expect(
        [amount, meta, balance].map((element) => lineCount(element)),
      ).toEqual([1, 1, 1]);
    }
  },
};

export const WithGoalPurchase: Story = {
  args: {
    isLoading: false,
    goalNames: { vacation: "Vacation" },
    transactions: [
      {
        id: "tx-1",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Deposit,
        date: "2024-01-01",
        amount: 2500,
        description: "January paycheck",
        createdAt: new Date("2024-01-01T12:00:00.000Z"),
        order: "V",
      },
      {
        id: "tx-2",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Expense,
        date: "2024-01-05",
        amount: 400,
        description: "Airfare",
        goalId: "vacation",
        createdAt: new Date("2024-01-05T12:00:00.000Z"),
        order: "V",
      },
      {
        id: "tx-3",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Expense,
        date: "2024-01-10",
        amount: 120.5,
        description: "Grocery run",
        createdAt: new Date("2024-01-10T12:00:00.000Z"),
        order: "V",
      },
    ],
  },
};

/** A Bill's payment (#1291): named as the Bill's, and skipped, not deleted. */
export const WithBillPayment: Story = {
  args: {
    isLoading: false,
    goalNames: { phone: "Phone" },
    budgetIds: new Set(["phone"]),
    transactions: [
      {
        id: "tx-1",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Deposit,
        date: "2024-01-01",
        amount: 2500,
        description: "January paycheck",
        createdAt: new Date("2024-01-01T12:00:00.000Z"),
        order: "V",
      },
      {
        id: "phone_2024-01-15",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Expense,
        date: "2024-01-15",
        amount: 60,
        description: "Phone",
        goalId: "phone",
        billDueOn: "2024-01-15",
        createdAt: new Date("2024-01-15T12:00:00.000Z"),
        order: "V",
      },
    ],
  },
};

export const WithGoalTransfer: Story = {
  args: {
    isLoading: false,
    goalNames: { roof: "Roof" },
    transactions: [
      {
        id: "tx-1",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Deposit,
        date: "2024-01-01",
        amount: 2500,
        description: "January paycheck",
        createdAt: new Date("2024-01-01T12:00:00.000Z"),
        order: "V",
      },
      {
        id: "tx-2",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Expense,
        date: "2024-02-01",
        amount: 600,
        description: "Funding for Bike, moved to another ledger",
        goalId: "bike-old",
        transferId: "bike-old",
        createdAt: new Date("2024-02-01T12:00:00.000Z"),
        order: "V",
      },
    ],
  },
};

/**
 * A starting balance (#849) marks where the history begins: a muted band
 * labelled "Start of history", showing its cash and invested parts, below
 * every later transaction.
 */
export const WithStartingBalance: Story = {
  args: {
    isLoading: false,
    transactions: [
      {
        id: "tx-start",
        ledgerId: "ledger-1",
        type: BudgetLedgerTransactionType.Deposit,
        date: "2024-01-01",
        amount: 2500,
        description: "Starting balance",
        kind: "startingBalance",
        investedAmount: 2000,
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
    ],
  },
  play: async ({ canvasElement }) => {
    const rows = canvasElement.querySelectorAll("tbody tr");
    await expect(rows[rows.length - 1]?.textContent).toContain(
      "Start of history",
    );
  },
};
