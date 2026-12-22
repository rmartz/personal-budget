import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { OpeningCashCap } from "@/lib/ledgers/cash-cap-history";

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id: "-Na",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Deposit,
    date: "2026-12-05",
    amount: 100,
    description: "Paycheck",
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    order: "V",
    ...overrides,
  };
}

const startingBalance = makeTransaction({
  amount: 500,
  date: "2026-12-01",
  description: "Starting balance",
  id: "-Nstart",
  kind: "startingBalance",
  order: "M",
});
const opening: OpeningCashCap = { cashCap: 1000, day: "2026-12-01" };

function renderList(transactions: BudgetLedgerTransaction[]) {
  render(
    <LedgerTransactionListView
      openingCashCap={opening}
      postedThrough="2099-12-31"
      ledgerName="Car Maintenance"
      transactions={transactions}
      isLoading={false}
      onAddExpense={() => undefined}
      onDeleteTransaction={() => undefined}
    />,
  );
}

afterEach(cleanup);

describe("LedgerTransactionListView — opening cash cap (#1161)", () => {
  it("names the cap on the Start of history row", () => {
    renderList([startingBalance, makeTransaction()]);
    expect(
      screen
        .getByText(
          LEDGER_TRANSACTION_LIST_COPY.startingBalanceCashCap({
            cashCap: "$1,000.00",
          }),
        )
        .closest("tr")
        ?.getAttribute("data-starting-balance"),
    ).toBe("true");
  });

  it("shows no separate cap row beside a starting balance", () => {
    renderList([startingBalance, makeTransaction()]);
    expect(
      screen.queryByText(
        LEDGER_TRANSACTION_LIST_COPY.cashCapOpening({ cashCap: "$1,000.00" }),
        { exact: false },
      ),
    ).toBeNull();
  });

  it("opens the history with the cap when there is no starting balance", () => {
    renderList([makeTransaction()]);
    const rows = screen.getAllByRole("row");
    expect(rows.at(-1)?.textContent).toContain(
      LEDGER_TRANSACTION_LIST_COPY.cashCapOpening({ cashCap: "$1,000.00" }),
    );
  });
});
