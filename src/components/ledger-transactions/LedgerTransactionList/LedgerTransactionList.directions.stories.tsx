import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

const { Deposit, Expense } = BudgetLedgerTransactionType;

const base = {
  createdAt: new Date("2026-11-01T12:00:00.000Z"),
  ledgerId: "ledger-1",
  order: "V",
};

/**
 * The icon at each row's left edge shows money in, money out or, for a move
 * between cash and Investments, neither (#1427): on scheduled, posted and
 * past-month rows alike.
 */
const meta: Meta<typeof LedgerTransactionListView> = {
  component: LedgerTransactionListView,
  title: "Ledgers/LedgerTransactionList/Directions",
  args: {
    isLoading: false,
    ledgerName: "Car Maintenance",
    onAddDeposit: () => undefined,
    onAddExpense: () => undefined,
    onDeleteTransaction: () => undefined,
    onEditTransaction: () => undefined,
    postedThrough: "2026-12-20",
    transactions: [
      {
        ...base,
        amount: 1200,
        date: "2026-11-01",
        description: "Starting balance",
        id: "start",
        kind: "startingBalance",
        type: Deposit,
      },
      {
        ...base,
        amount: 64.5,
        date: "2026-11-18",
        description: "Oil change",
        id: "oil",
        type: Expense,
      },
      {
        ...base,
        amount: 300,
        date: "2026-12-01",
        description: "December savings",
        id: "savings",
        type: Deposit,
      },
      {
        ...base,
        amount: 0,
        date: "2026-12-05",
        description: "Moved to investments",
        id: "move",
        investedChange: 400,
        kind: "investmentMove",
        type: Deposit,
      },
      {
        ...base,
        amount: 150,
        date: "2026-12-08",
        description: "New tires",
        goalId: "tires",
        id: "transfer-out",
        transferId: "transfer-1",
        type: Expense,
      },
      {
        ...base,
        amount: 480,
        date: "2026-12-12",
        description: "Brake pads and rotors",
        id: "brakes",
        notes: "Two-year warranty from the corner garage",
        type: Expense,
      },
      {
        ...base,
        amount: 89,
        date: "2026-12-28",
        description: "Registration renewal",
        id: "registration",
        type: Expense,
      },
      {
        ...base,
        amount: 300,
        date: "2027-01-01",
        description: "January savings",
        id: "scheduled-savings",
        type: Deposit,
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const cells = [
      ...canvasElement.querySelectorAll("td[data-transaction-direction]"),
    ];
    // Newest first.
    await expect(
      cells.map((cell) => cell.getAttribute("data-transaction-direction")),
    ).toEqual(["in", "out", "out", "out", "moved", "in", "out", "in"]);
    for (const cell of cells) {
      await expect(cell.querySelector("svg")?.checkVisibility()).toBe(true);
      // The strip fills its row's height.
      await expect(cell.getBoundingClientRect().height).toBeCloseTo(
        cell.parentElement?.getBoundingClientRect().height ?? 0,
        0,
      );
    }
  },
};

export default meta;
type Story = StoryObj<typeof LedgerTransactionListView>;

/** A wide card. */
export const Wide: Story = {};

/** A phone-width card, where each row stacks (#1207). */
export const Narrow: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 343 }}>
        <Story />
      </div>
    ),
  ],
};
