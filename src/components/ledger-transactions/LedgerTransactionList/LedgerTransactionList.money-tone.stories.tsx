import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

const { Deposit, Expense } = BudgetLedgerTransactionType;

function makeTransaction(
  day: string,
  description: string,
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id: day,
    ledgerId: "ledger-1",
    type: Expense,
    date: `2026-11-${day}`,
    amount: 40,
    description,
    createdAt: new Date("2026-11-01T12:00:00.000Z"),
    order: "V",
    ...overrides,
  };
}

/**
 * Deposits are blue and expenses yellow (#1456), in the icon and a light tint
 * across the row. A transfer and a starting balance stay grey.
 */
const meta: Meta<typeof LedgerTransactionListView> = {
  component: LedgerTransactionListView,
  title: "Ledgers/LedgerTransactionList/Money Tone",
  args: {
    postedThrough: "2099-12-31",
    ledgerName: "Household",
    isLoading: false,
    onAddExpense: () => undefined,
    onDeleteTransaction: () => undefined,
    onEditTransaction: () => undefined,
    transactions: [
      makeTransaction("01", "Starting balance", {
        amount: 900,
        kind: "startingBalance",
        order: "M",
        type: Deposit,
      }),
      makeTransaction("04", "Paycheck", { amount: 600, type: Deposit }),
      makeTransaction("06", "Refund", { type: Deposit }),
      makeTransaction("09", "Groceries"),
      makeTransaction("12", "Oil change"),
      makeTransaction("15", "Moved to Vacation", { transferId: "transfer-1" }),
      makeTransaction("18", "Bus pass"),
    ],
  },
};

export default meta;
type Story = StoryObj<typeof LedgerTransactionListView>;

/** Any CSS colour's relative luminance, as WCAG defines it. */
function luminance(color: string): number {
  const context = document.createElement("canvas").getContext("2d");
  if (context === null) return NaN;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0] = [
    ...context.getImageData(0, 0, 1, 1).data,
  ].map((value) => {
    const channel = value / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** How far an element's colour stands out from a background, from 1 to 21. */
function contrast(element: Element, background: Element): number {
  const [light = NaN, dark = NaN] = [
    luminance(getComputedStyle(element).color),
    luminance(getComputedStyle(background).backgroundColor),
  ].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/** Icons keep 3:1 on their strip and muted text 4.5:1, hovered rows included. */
export const DepositsAndExpenses: Story = {
  play: async ({ canvasElement }) => {
    const rows = [
      ...canvasElement.querySelectorAll<HTMLTableRowElement>(
        "tr.alternating-row",
      ),
    ];
    await expect(rows).toHaveLength(6);
    for (const hover of ["", "0.022"]) {
      for (const row of rows) {
        row.style.setProperty("--row-hover", hover);
        const strip = row.cells[0];
        const date = row.cells[1];
        const icon = strip?.querySelector("svg");
        if (!strip || !date || !icon) throw new Error("A row has no icon.");
        await expect(contrast(icon, strip)).toBeGreaterThanOrEqual(3);
        await expect(contrast(date, row)).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const row of rows) row.style.removeProperty("--row-hover");
  },
};
