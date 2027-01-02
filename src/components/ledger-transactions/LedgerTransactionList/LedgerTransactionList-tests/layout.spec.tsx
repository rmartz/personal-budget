import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

afterEach(cleanup);

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id: "-Na",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Expense,
    date: "2026-12-13",
    amount: 1500,
    description: "Transmission repair",
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    order: "V",
    ...overrides,
  };
}

function renderList(transactions: BudgetLedgerTransaction[]) {
  render(
    <LedgerTransactionListView
      postedThrough="2099-12-31"
      ledgerName="Car"
      transactions={transactions}
      isLoading={false}
      onAddExpense={() => undefined}
      onDeleteTransaction={() => undefined}
    />,
  );
}

/** The cells of the `row`th transaction row, counted from 1. */
function cellsOf(row: number): HTMLTableCellElement[] {
  const transactionRows = screen
    .getAllByRole("row")
    .filter((tr) => tr.querySelector("td") !== null);
  return Array.from(
    transactionRows[row - 1]?.querySelectorAll<HTMLTableCellElement>(
      "td:not([aria-hidden])",
    ) ?? [],
  );
}

describe("LedgerTransactionListView — rows", () => {
  it("shows an expense amount with a true minus sign", () => {
    renderList([makeTransaction()]);
    expect(cellsOf(1)[3]?.firstElementChild?.textContent).toBe("−$1,500.00");
  });

  it("shows a negative running balance with a true minus sign", () => {
    renderList([makeTransaction()]);
    expect(cellsOf(1)[4]?.textContent).toBe("−$1,500.00");
  });

  it.each([
    ["date", 0],
    ["type", 1],
    ["amount", 3],
    ["balance", 4],
  ])("keeps the %s on one line", (_name, column) => {
    renderList([makeTransaction()]);
    expect(cellsOf(1)[column]?.className).toContain("whitespace-nowrap");
  });

  it("lets the description wrap", () => {
    renderList([makeTransaction()]);
    expect(cellsOf(1)[2]?.className).not.toContain("whitespace-nowrap");
  });
});

// happy-dom has no layout, so these pin the container-query classes that
// stack each row in a narrow card (#1207). The LedgerDetailView layout
// stories measure the real layout at 375px.
describe("LedgerTransactionListView — narrow card (#1207)", () => {
  it.each([
    ["date", 0],
    ["type", 1],
    ["balance", 4],
  ])("shows the %s column only in a wide card", (_name, column) => {
    renderList([makeTransaction()]);
    expect(cellsOf(1)[column]?.className).toMatch(
      /(^| )hidden( |$).*@2xl:table-cell/,
    );
  });

  it("puts the date and type under the description", () => {
    renderList([makeTransaction()]);
    const meta = cellsOf(1)[2]?.querySelector("[data-narrow-meta]");
    expect(meta?.textContent).toBe(
      `Dec 13, 2026 ${LEDGER_TRANSACTION_LIST_COPY.narrowDetailSeparator} ${LEDGER_TRANSACTION_LIST_COPY.typeExpense}`,
    );
  });

  it("shows the date and type line only in a narrow card", () => {
    renderList([makeTransaction()]);
    const meta = cellsOf(1)[2]?.querySelector("[data-narrow-meta]");
    expect(meta?.className).toContain("@2xl:hidden");
  });

  it("puts the running balance under the amount", () => {
    renderList([makeTransaction()]);
    const balance = cellsOf(1)[3]?.querySelector("[data-narrow-balance]");
    expect(balance?.textContent).toBe("−$1,500.00");
  });

  it("marks a negative balance under the amount in red", () => {
    renderList([makeTransaction()]);
    const balance = cellsOf(1)[3]?.querySelector("[data-narrow-balance]");
    expect(balance?.className).toContain("text-destructive");
  });

  it("names the balance in the amount column's heading", () => {
    renderList([makeTransaction()]);
    expect(
      screen.getByRole("columnheader", {
        name: `${LEDGER_TRANSACTION_LIST_COPY.columnAmount} ${LEDGER_TRANSACTION_LIST_COPY.columnBalance}`,
      }),
    ).toBeDefined();
  });

  it("names the balance in that heading only in a narrow card", () => {
    renderList([makeTransaction()]);
    const heading = screen.getByRole("columnheader", {
      name: `${LEDGER_TRANSACTION_LIST_COPY.columnAmount} ${LEDGER_TRANSACTION_LIST_COPY.columnBalance}`,
    });
    expect(heading.querySelector("span")?.className).toContain("@2xl:hidden");
  });
});
