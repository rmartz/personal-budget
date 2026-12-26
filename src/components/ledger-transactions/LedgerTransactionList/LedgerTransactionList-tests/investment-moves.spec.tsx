import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_TRANSACTION_LIST_COPY as COPY } from "@/components/ledger-transactions/copy";
import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

afterEach(cleanup);

// A move between the ledger's cash and its investments (#1137).

const paycheck: BudgetLedgerTransaction = {
  amount: 1500,
  createdAt: new Date("2026-12-01T12:00:00.000Z"),
  date: "2026-12-01",
  description: "Paycheck",
  id: "tx-pay",
  ledgerId: "ledger-1",
  order: "V",
  type: BudgetLedgerTransactionType.Deposit,
};

function makeMove(investedChange: number): BudgetLedgerTransaction {
  return {
    amount: 0,
    createdAt: new Date("2026-12-15T12:00:00.000Z"),
    date: "2026-12-15",
    description: "Moved",
    id: "tx-move",
    investedChange,
    kind: "investmentMove",
    ledgerId: "ledger-1",
    order: "V",
    type: BudgetLedgerTransactionType.Deposit,
  };
}

function renderList(
  move: BudgetLedgerTransaction,
  onEditTransaction = vi.fn(),
) {
  render(
    <LedgerTransactionListView
      postedThrough="2099-12-31"
      ledgerName="Travel"
      transactions={[paycheck, move]}
      isLoading={false}
      onAddExpense={vi.fn()}
      onDeleteTransaction={vi.fn()}
      onEditTransaction={onEditTransaction}
    />,
  );
}

function moveRow() {
  return screen.getByText("Moved").closest("tr");
}

describe("LedgerTransactionListView — investment moves", () => {
  it.each([
    [800, COPY.typeMoveToInvestments],
    [-300, COPY.typeMoveToCash],
  ])("says which way %d went", (change, label) => {
    renderList(makeMove(change));
    expect(moveRow()?.textContent).toContain(label);
  });

  it("shows how much moved", () => {
    renderList(makeMove(800));
    expect(moveRow()?.textContent).toContain("$800.00");
  });

  it("leaves the running balance where it was", () => {
    renderList(makeMove(800));
    expect(
      moveRow()?.querySelector("[data-transaction-actions-cell]")
        ?.previousElementSibling?.textContent,
    ).toBe("$1,500.00");
  });

  it("opens the move for editing (#1154)", () => {
    const onEdit = vi.fn();
    const move = makeMove(800);
    renderList(move, onEdit);
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.editAriaLabel({ description: "Moved" }),
      }),
    );
    expect(onEdit).toHaveBeenCalledWith(
      expect.objectContaining({ id: move.id }),
    );
  });

  it("can be deleted", () => {
    renderList(makeMove(800));
    expect(
      screen.getByRole("button", {
        name: COPY.deleteAriaLabel({ description: "Moved" }),
      }),
    ).toBeDefined();
  });
});
