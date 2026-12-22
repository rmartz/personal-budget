import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_TRANSACTION_LIST_COPY as COPY } from "@/components/ledger-transactions/copy";
import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import type { ClosedGoal } from "@/components/ledger-transactions/LedgerTransactionList/transaction-rows";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

afterEach(cleanup);

const bonus: BudgetLedgerTransaction = {
  id: "tx-bonus",
  ledgerId: "ledger-1",
  type: BudgetLedgerTransactionType.Deposit,
  date: "2026-03-09",
  createdAt: new Date("2026-03-09T12:00:00.000Z"),
  order: "V",
  amount: 500,
  description: "Bonus",
  goalId: "italy",
};

function renderList(
  goalNames: Partial<Record<string, string>>,
  closedGoals: Partial<Record<string, ClosedGoal>> = {},
) {
  render(
    <LedgerTransactionListView
      postedThrough="2099-12-31"
      ledgerName="Travel"
      transactions={[bonus]}
      goalNames={goalNames}
      closedGoals={closedGoals}
      isLoading={false}
      onAddExpense={vi.fn()}
      onDeleteTransaction={vi.fn()}
    />,
  );
}

function clickDelete() {
  fireEvent.click(
    screen.getByRole("button", {
      name: COPY.deleteAriaLabel({ description: "Bonus" }),
    }),
  );
}

describe("LedgerTransactionListView — earmarked deposits", () => {
  it("names the goal the deposit is for", () => {
    renderList({ italy: "Italy" });
    expect(
      screen.getByRole("link", { name: COPY.earmarkLinkLabel("Italy") }),
    ).toBeDefined();
  });

  it("says when the deposit's goal is no longer in this ledger", () => {
    renderList({});
    expect(screen.getByText(COPY.earmarkGoneLabel)).toBeDefined();
  });

  it("says deleting it takes the goal's funding", () => {
    renderList({ italy: "Italy" });
    clickDelete();
    expect(
      screen.getByText(COPY.deleteEarmarkDescription("Italy")),
    ).toBeDefined();
  });

  it("never asks to reopen or delete a closed goal when deleting it", () => {
    renderList({ italy: "Italy" }, { italy: {} });
    clickDelete();
    expect(
      screen.queryByRole("button", { name: COPY.deleteReopenGoalButton }),
    ).toBeNull();
  });

  it("warns as for any transaction when its goal is no longer here", () => {
    renderList({});
    clickDelete();
    expect(screen.getByText(COPY.deleteConfirmDescription)).toBeDefined();
  });

  it("warns as for any transaction when its goal has closed", () => {
    renderList({ italy: "Italy" }, { italy: {} });
    clickDelete();
    expect(screen.getByText(COPY.deleteConfirmDescription)).toBeDefined();
  });
});
