import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import type { LedgerTransactionRowData } from "@/components/ledger-transactions/LedgerTransactionRow";
import { LedgerTransactionRow } from "@/components/ledger-transactions/LedgerTransactionRow";
import { ACTIONS_CELL_BG } from "@/components/ledger-transactions/narrow-table";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

afterEach(cleanup);

function makeRow(
  overrides: Partial<LedgerTransactionRowData> = {},
): LedgerTransactionRowData {
  return {
    id: "tx-1",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Deposit,
    date: "2026-12-13",
    amount: 250,
    description: "Paycheck",
    createdAt: new Date("2026-12-13T12:00:00.000Z"),
    order: "V",
    runningBalance: 900,
    isGoalTransfer: false,
    ...overrides,
  };
}

function renderRow(
  transaction: LedgerTransactionRowData,
  { isScheduled = false } = {},
) {
  render(
    <table>
      <tbody>
        <LedgerTransactionRow
          transaction={transaction}
          isScheduled={isScheduled}
          onDelete={() => undefined}
        />
      </tbody>
    </table>,
  );
}

/** The line under the description that a narrow card shows (#1207). */
const narrowMeta = () => document.querySelector("[data-narrow-meta]");

describe("LedgerTransactionRow — narrow card (#1207)", () => {
  it("names a deposit on the line under its description", () => {
    renderRow(makeRow());
    expect(narrowMeta()?.textContent).toContain(
      LEDGER_TRANSACTION_LIST_COPY.typeDeposit,
    );
  });

  it("names a move to investments on the line under its description", () => {
    renderRow(makeRow({ investedChange: 300, kind: "investmentMove" }));
    expect(narrowMeta()?.textContent).toContain(
      LEDGER_TRANSACTION_LIST_COPY.typeMoveToInvestments,
    );
  });

  it("marks a scheduled transaction on the line under its description", () => {
    renderRow(makeRow(), { isScheduled: true });
    expect(screen.getByTestId("scheduled-badge-narrow").textContent).toBe(
      LEDGER_TRANSACTION_LIST_COPY.scheduledBadge,
    );
  });

  it("leaves an unscheduled transaction unmarked under its description", () => {
    renderRow(makeRow());
    expect(screen.queryByTestId("scheduled-badge-narrow")).toBeNull();
  });

  it("shows the running balance under the amount", () => {
    renderRow(makeRow({ runningBalance: 1234.5 }));
    expect(document.querySelector("[data-narrow-balance]")?.textContent).toBe(
      "$1,234.50",
    );
  });

  it("leaves a positive balance under the amount uncoloured", () => {
    renderRow(makeRow());
    expect(
      document.querySelector("[data-narrow-balance]")?.className,
    ).not.toContain("text-destructive");
  });
});

describe("LedgerTransactionRow — actions cell background", () => {
  /** The row's last cell: its actions, pinned on touch screens. */
  const actionsCell = () => document.querySelector("tr")?.lastElementChild;

  it("tints a starting balance's actions cell like its row", () => {
    renderRow(makeRow({ kind: "startingBalance" }));
    expect(actionsCell()?.className).toContain(ACTIONS_CELL_BG.startingBalance);
  });

  it("gives a transaction's actions cell the card's background", () => {
    renderRow(makeRow());
    expect(actionsCell()?.className).toContain(ACTIONS_CELL_BG.row);
  });
});
