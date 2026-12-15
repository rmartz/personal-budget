import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

import { LedgerTransactionListView } from "../LedgerTransactionList";

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id: "-Na",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Deposit,
    date: "2026-12-03",
    amount: 100,
    description: "Paycheck",
    ...overrides,
  };
}

function renderList(transactions: BudgetLedgerTransaction[]) {
  render(
    <LedgerTransactionListView
      ledgerName="Groceries"
      transactions={transactions}
      isLoading={false}
      onAddExpense={() => undefined}
      onDeleteTransaction={() => undefined}
    />,
  );
}

describe("LedgerTransactionListView — dates in a timezone behind UTC", () => {
  let originalTZ: string | undefined;

  beforeEach(() => {
    originalTZ = process.env["TZ"];
    process.env["TZ"] = "America/Los_Angeles";
  });

  afterEach(() => {
    cleanup();
    if (originalTZ === undefined) delete process.env["TZ"];
    else process.env["TZ"] = originalTZ;
  });

  it("shows a deposit on the day it was dated", () => {
    renderList([makeTransaction()]);
    expect(screen.getByText("Dec 3, 2026")).toBeDefined();
  });

  it("shows an expense on the day it was dated", () => {
    renderList([
      makeTransaction({ type: BudgetLedgerTransactionType.Expense }),
    ]);
    expect(screen.getByText("Dec 3, 2026")).toBeDefined();
  });

  it("lists a same-day deposit and expense in replay order", () => {
    renderList([
      makeTransaction({
        id: "-Na",
        type: BudgetLedgerTransactionType.Expense,
        description: "Groceries",
      }),
      makeTransaction({ id: "-Nb", description: "Paycheck" }),
    ]);
    const descriptions = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => row.querySelectorAll("td")[2]?.textContent);
    expect(descriptions).toEqual(["Paycheck", "Groceries"]);
  });
});
