import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import { SPEND_OUTCOME_NOTE_COPY } from "@/components/spend-outcome/SpendOutcomeNote";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

afterEach(cleanup);

const setAside: BudgetLedgerTransaction = {
  amount: 300,
  createdAt: new Date("2026-01-01T12:00:00.000Z"),
  date: "2026-12-01",
  description: "Monthly set-aside",
  id: "set-aside",
  ledgerId: "ledger-1",
  order: "V",
  type: BudgetLedgerTransactionType.Deposit,
};

function renderList(
  transactions: BudgetLedgerTransaction[],
  deleteBelowZero: (id: string) => number,
) {
  return (
    <LedgerTransactionListView
      postedThrough="2026-12-28"
      ledgerName="Car Maintenance"
      transactions={transactions}
      isLoading={false}
      onAddExpense={() => undefined}
      onDeleteTransaction={() => undefined}
      deleteBelowZero={deleteBelowZero}
    />
  );
}

function openDelete() {
  fireEvent.click(
    screen.getByRole("button", {
      name: LEDGER_TRANSACTION_LIST_COPY.deleteAriaLabel({
        description: "Monthly set-aside",
      }),
    }),
  );
}

describe("LedgerTransactionListView delete warning", () => {
  it("warns when deleting the row takes the Ledger's cash below zero", () => {
    const deleteBelowZero = vi.fn(() => 120);
    render(renderList([setAside], deleteBelowZero));
    openDelete();
    expect(deleteBelowZero).toHaveBeenCalledWith("set-aside");
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$120.00" }),
      ),
    ).toBeDefined();
  });

  it("keeps the warning once the deleted row is gone", () => {
    const { rerender } = render(renderList([setAside], () => 120));
    openDelete();
    rerender(renderList([], () => 0));
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$120.00" }),
      ),
    ).toBeDefined();
  });
});
