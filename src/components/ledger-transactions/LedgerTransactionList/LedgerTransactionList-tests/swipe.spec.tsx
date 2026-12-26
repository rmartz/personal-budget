import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import { stubSwipeActionsWidth } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/stub-actions-width";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

stubSwipeActionsWidth(160);
afterEach(cleanup);

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction>,
): BudgetLedgerTransaction {
  return {
    id: "-Na",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Expense,
    date: "2026-03-05",
    amount: 40,
    description: "Groceries",
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    order: "V",
    ...overrides,
  };
}

function swipeOpen(text: string) {
  const cell = screen.getByText(text);
  const at = (x: number) => ({
    clientX: x,
    clientY: 40,
    pointerId: 1,
    pointerType: "touch",
  });
  fireEvent.pointerDown(cell, at(300));
  fireEvent.pointerMove(cell, at(250));
  fireEvent.pointerMove(cell, at(120));
  fireEvent.pointerUp(cell, at(120));
}

const offsetOf = (text: string) =>
  screen
    .getByText(text)
    .closest<HTMLElement>("[data-swipe-row]")
    ?.style.getPropertyValue("--swipe-offset");

describe("LedgerTransactionListView — swiping", () => {
  it("keeps one transaction open at a time, across months", () => {
    render(
      <LedgerTransactionListView
        postedThrough="2099-12-31"
        ledgerName="Test Ledger"
        transactions={[
          makeTransaction({ id: "-Na", description: "Groceries" }),
          makeTransaction({
            id: "-Nb",
            date: "2026-02-10",
            description: "Haircut",
          }),
        ]}
        isLoading={false}
        onAddExpense={() => undefined}
        onDeleteTransaction={() => undefined}
      />,
    );
    swipeOpen("Groceries");
    expect(offsetOf("Groceries")).toBe("-160px");
    swipeOpen("Haircut");
    expect(offsetOf("Haircut")).toBe("-160px");
    expect(offsetOf("Groceries")).toBe("0px");
  });
});
