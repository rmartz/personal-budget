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
    id: "tx-posted",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Deposit,
    date: "2026-12-20",
    amount: 100,
    description: "Paycheck",
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    order: "V",
    ...overrides,
  };
}

const transactions = [
  makeTransaction(),
  makeTransaction({
    id: "tx-scheduled",
    date: "2027-01-01",
    description: "Bonus",
  }),
];

function renderList(postedThrough: string | undefined) {
  render(
    <LedgerTransactionListView
      ledgerName="Groceries"
      postedThrough={postedThrough}
      transactions={transactions}
      isLoading={false}
      onAddExpense={() => undefined}
      onDeleteTransaction={() => undefined}
    />,
  );
}

function scheduledDescriptions() {
  return screen
    .queryAllByTestId("scheduled-badge")
    .map(
      (badge) => badge.closest("tr")?.querySelectorAll("td")[2]?.textContent,
    );
}

describe("LedgerTransactionListView — scheduled transactions (#1157)", () => {
  it("marks a transaction dated after the posted day as Scheduled", () => {
    renderList("2026-12-28");
    expect(scheduledDescriptions()).toEqual(["Bonus"]);
  });

  it("labels the mark from copy", () => {
    renderList("2026-12-28");
    expect(screen.getByTestId("scheduled-badge").textContent).toBe(
      LEDGER_TRANSACTION_LIST_COPY.scheduledBadge,
    );
  });

  it("marks nothing once every date has posted", () => {
    renderList("2027-01-01");
    expect(scheduledDescriptions()).toEqual([]);
  });

  it("marks nothing without a posted day", () => {
    renderList(undefined);
    expect(scheduledDescriptions()).toEqual([]);
  });
});
