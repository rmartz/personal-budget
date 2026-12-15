import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

import { LEDGER_TRANSACTION_LIST_COPY as COPY } from "../copy";
import { LedgerTransactionListView } from "../LedgerTransactionList";

afterEach(cleanup);

function makeExpense(id: string, description: string): BudgetLedgerTransaction {
  return {
    id,
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Expense,
    date: new Date("2026-03-09T12:00:00.000Z"),
    amount: 400,
    description,
  };
}

function renderList(onDeleteTransaction = vi.fn()) {
  render(
    <LedgerTransactionListView
      ledgerName="Travel"
      transactions={[
        makeExpense("tx-air", "Airfare"),
        makeExpense("tx-food", "Groceries"),
      ]}
      goalLinks={{ "tx-air": { goalId: "vacation", goalName: "Vacation" } }}
      isLoading={false}
      onAddExpense={vi.fn()}
      onDeleteTransaction={onDeleteTransaction}
    />,
  );
}

describe("LedgerTransactionListView — goal purchases", () => {
  it("links an expense recorded for a goal to that goal", () => {
    renderList();
    expect(
      screen
        .getByRole("link", { name: COPY.goalLinkLabel("Vacation") })
        .getAttribute("href"),
    ).toBe("/goals/vacation/purchase");
  });

  it("marks only the expenses that came from a goal", () => {
    renderList();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("names the goal when deleting one of its expenses", () => {
    renderList();
    fireEvent.click(
      screen.getByRole("button", {
        name: `${COPY.deleteButtonLabel}: Airfare`,
      }),
    );
    expect(
      screen.getByText(COPY.deleteGoalPurchaseDescription("Vacation")),
    ).toBeDefined();
  });

  it("gives the usual warning when deleting an expense entered directly", () => {
    renderList();
    fireEvent.click(
      screen.getByRole("button", {
        name: `${COPY.deleteButtonLabel}: Groceries`,
      }),
    );
    expect(screen.getByText(COPY.deleteConfirmDescription)).toBeDefined();
  });
});
