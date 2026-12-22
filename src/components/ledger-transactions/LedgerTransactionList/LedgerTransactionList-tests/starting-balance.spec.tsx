import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { formatCurrency } from "@/lib/formatters";

afterEach(cleanup);

const startingBalance: BudgetLedgerTransaction = {
  id: "tx-start",
  ledgerId: "ledger-1",
  type: BudgetLedgerTransactionType.Deposit,
  date: "2026-03-02",
  createdAt: new Date("2026-03-02T12:00:00.000Z"),
  order: "V",
  amount: 2500,
  description: "Starting balance",
  kind: "startingBalance",
  investedAmount: 2000,
};

const groceries: BudgetLedgerTransaction = {
  id: "tx-food",
  ledgerId: "ledger-1",
  type: BudgetLedgerTransactionType.Expense,
  date: "2026-03-09",
  createdAt: new Date("2026-03-09T12:00:00.000Z"),
  order: "V",
  amount: 80,
  description: "Groceries",
};

function renderList() {
  render(
    <LedgerTransactionListView
      postedThrough="2099-12-31"
      ledgerName="Travel"
      transactions={[startingBalance, groceries]}
      isLoading={false}
      onAddExpense={vi.fn()}
      onDeleteTransaction={vi.fn()}
    />,
  );
}

function startingRow() {
  return document.querySelector("[data-starting-balance]");
}

describe("LedgerTransactionListView — starting balance", () => {
  it("labels it as the start of the history in words", () => {
    renderList();
    expect(startingRow()?.textContent).toContain(
      LEDGER_TRANSACTION_LIST_COPY.typeStartingBalance,
    );
  });

  it("shows its cash and invested parts", () => {
    renderList();
    expect(
      screen.getByText(
        LEDGER_TRANSACTION_LIST_COPY.startingBalanceParts(
          formatCurrency(500),
          formatCurrency(2000),
        ),
      ),
    ).toBeDefined();
  });

  it("sits last, below newer transactions", () => {
    renderList();
    const rows = [...document.querySelectorAll("tbody tr")];
    expect(rows.at(-1)).toBe(startingRow());
  });

  // It changes only through Edit ledger (#849).
  it("has no edit or delete actions", () => {
    renderList();
    expect(startingRow()?.querySelectorAll("button").length).toBe(0);
  });

  it("marks only the starting balance", () => {
    renderList();
    expect(document.querySelectorAll("[data-starting-balance]").length).toBe(1);
  });
});
