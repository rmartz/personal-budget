import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

const { Deposit, Expense } = BudgetLedgerTransactionType;

function makeTransaction(
  id: string,
  date: string,
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id,
    ledgerId: "ledger-1",
    type: Expense,
    date,
    amount: 40,
    description: `Transaction ${id}`,
    createdAt: new Date("2026-11-01T12:00:00.000Z"),
    order: "V",
    ...overrides,
  };
}

/**
 * Every second transaction is very slightly darker (#1455). The month
 * headings, a cash cap change and the starting balance keep their own look and
 * don't count, and each month starts again on the plain shade.
 */
const meta: Meta<typeof LedgerTransactionListView> = {
  component: LedgerTransactionListView,
  title: "Ledgers/LedgerTransactionList/Row Shade",
  args: {
    postedThrough: "2099-12-31",
    ledgerName: "Household",
    isLoading: false,
    onAddExpense: () => undefined,
    onDeleteTransaction: () => undefined,
    onEditTransaction: () => undefined,
    cashCapChanges: [{ day: "2026-12-10", kind: "set", cashCap: 500 }],
    transactions: [
      makeTransaction("start", "2026-11-01", {
        amount: 900,
        description: "Starting balance",
        kind: "startingBalance",
        order: "M",
        type: Deposit,
      }),
      makeTransaction("nov-1", "2026-11-12"),
      makeTransaction("nov-2", "2026-11-20"),
      makeTransaction("nov-3", "2026-11-28"),
      makeTransaction("dec-1", "2026-12-05", { amount: 600, type: Deposit }),
      makeTransaction("dec-2", "2026-12-14"),
      makeTransaction("dec-3", "2026-12-20"),
    ],
  },
};

export default meta;
type Story = StoryObj<typeof LedgerTransactionListView>;

const backgroundOf = (element: Element) =>
  getComputedStyle(element).backgroundColor;

const transactionRows = (canvasElement: HTMLElement) =>
  [...canvasElement.querySelectorAll("tr")].filter(
    (row) =>
      row.querySelector("[data-transaction-actions]") !== null &&
      !row.hasAttribute("data-starting-balance"),
  );

export const Alternating: Story = {
  play: async ({ canvasElement }) => {
    const shades = transactionRows(canvasElement).map(backgroundOf);
    const [plain, shaded] = shades;
    await expect(shaded).not.toBe(plain);
    // December's three, around the cash cap change, then November's three.
    await expect(shades).toEqual([plain, shaded, plain, plain, shaded, plain]);
  },
};

const panelMatches = (row: HTMLElement) => {
  const panel = row.querySelector("[data-transaction-actions]");
  return panel !== null && backgroundOf(panel) === backgroundOf(row);
};

/** The hover actions' panel is its row's colour on both shades. */
export const ActionsPanel: Story = {
  play: async ({ canvasElement }) => {
    const rows = transactionRows(canvasElement);
    await expect(rows.map(panelMatches)).not.toContain(false);
  },
};

/**
 * Every row hovered: one shade for all, which the actions' panel takes too.
 * The test sets what `hoverable-row` does under the pointer, which it can't
 * hold, so the strength only has to differ from the alternate shade's.
 */
export const ActionsPanelHovered: Story = {
  play: async ({ canvasElement }) => {
    const rows = transactionRows(canvasElement);
    const atRest = rows.map(backgroundOf);
    for (const row of rows) row.style.setProperty("--row-hover", "3%");
    const hovered = new Set(rows.map(backgroundOf));
    await expect(hovered.size).toBe(1);
    await expect(atRest).not.toContain([...hovered][0]);
    await expect(rows.map(panelMatches)).not.toContain(false);
  },
};
