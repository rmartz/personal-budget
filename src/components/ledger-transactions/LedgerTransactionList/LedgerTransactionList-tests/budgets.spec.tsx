import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_TRANSACTION_LIST_COPY as COPY } from "@/components/ledger-transactions/copy";
import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

afterEach(cleanup);

const gas: BudgetLedgerTransaction = {
  id: "tx-gas",
  ledgerId: "ledger-1",
  type: BudgetLedgerTransactionType.Expense,
  date: "2026-03-09",
  createdAt: new Date("2026-03-09T12:00:00.000Z"),
  order: "V",
  amount: 40,
  description: "Gas",
  goalId: "fuel",
};

function renderList(
  transactions = [gas],
  goalNames: Partial<Record<string, string>> = { fuel: "Fuel" },
) {
  render(
    <LedgerTransactionListView
      postedThrough="2099-12-31"
      ledgerName="Car"
      transactions={transactions}
      goalNames={goalNames}
      budgetIds={new Set(["fuel"])}
      isLoading={false}
      onAddExpense={vi.fn()}
      onDeleteTransaction={vi.fn()}
    />,
  );
}

describe("LedgerTransactionListView — budget spending", () => {
  it("names the budget, with no goal link", () => {
    renderList();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("warns as for any expense when deleting it, naming no goal purchase", () => {
    renderList();
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.deleteAriaLabel({ description: "Gas" }),
      }),
    );
    expect(screen.getByText(COPY.deleteConfirmDescription)).toBeDefined();
  });

  it("says deleting a Bill's payment skips it (#1291)", () => {
    renderList([{ ...gas, billDueOn: "2026-03-09" }]);
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.skipAriaLabel({ description: "Gas" }),
      }),
    );
    expect(
      screen.getByText(COPY.skipBillPaymentDescription({ name: "Fuel" })),
    ).toBeDefined();
  });

  it("warns as for any expense when its Bill is gone (#1291)", () => {
    renderList([{ ...gas, billDueOn: "2026-03-09" }], {});
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.deleteAriaLabel({ description: "Gas" }),
      }),
    );
    expect(screen.getByText(COPY.deleteConfirmDescription)).toBeDefined();
  });

  it("names a Bill's payment as the Bill's (#1291)", () => {
    renderList([{ ...gas, billDueOn: "2026-03-09" }]);
    expect(
      screen.getByText(COPY.billLinkLabel({ name: "Fuel" })),
    ).toBeDefined();
  });

  it("names other budget spending as the budget's", () => {
    renderList();
    expect(screen.getByText(COPY.budgetLinkLabel("Fuel"))).toBeDefined();
  });

  it("keeps a deleted Bill's payment as the Bill's (#1291)", () => {
    render(
      <LedgerTransactionListView
        postedThrough="2099-12-31"
        ledgerName="Car"
        transactions={[{ ...gas, billDueOn: "2026-03-09" }]}
        goalNames={{}}
        budgetIds={new Set()}
        isLoading={false}
        onAddExpense={vi.fn()}
        onDeleteTransaction={vi.fn()}
      />,
    );
    expect(screen.getByText(COPY.deletedBillLabel)).toBeDefined();
  });
});
