import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { LedgerSummaryCards } from "@/components/ledger-detail/LedgerSummaryCards";
import {
  ledger,
  makeTransaction,
} from "@/components/ledger-detail/LedgerSummaryCards/LedgerSummaryCards-tests/fixtures";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { signedCurrencyFormatter } from "@/lib/formatters";

afterEach(cleanup);

// This month: a $500 paycheck, then a goal holding $120 moved to another
// ledger, taking its funding with it (#1134).
const paycheck = makeTransaction({ amount: 500, id: "pay" });
const goalMovedOut = makeTransaction({
  amount: 120,
  description: "Moved goal",
  goalId: "goal-1",
  id: "move-out",
  transferId: "move-1",
  type: BudgetLedgerTransactionType.Expense,
});

const rowText = (label: string) =>
  screen.getByText(label).closest("div")?.textContent;

describe("LedgerSummaryCards — transfers (#1134)", () => {
  it("leaves a moved goal's transfer out of this month's expenses", () => {
    render(
      <LedgerSummaryCards
        ledger={ledger}
        transactions={[paycheck, goalMovedOut]}
      />,
    );
    expect(rowText(LEDGER_DETAIL_COPY.monthExpensesLabel)).toContain("$0.00");
  });

  it("shows the transfer on its own signed line", () => {
    render(
      <LedgerSummaryCards
        ledger={ledger}
        transactions={[paycheck, goalMovedOut]}
      />,
    );
    expect(rowText(LEDGER_DETAIL_COPY.monthTransfersLabel)).toContain(
      signedCurrencyFormatter.format(-120),
    );
  });

  it("counts the transfer in net", () => {
    render(
      <LedgerSummaryCards
        ledger={ledger}
        transactions={[paycheck, goalMovedOut]}
      />,
    );
    expect(rowText(LEDGER_DETAIL_COPY.monthNetLabel)).toContain("$380.00");
  });

  it("has no transfers line in a month without a transfer", () => {
    render(<LedgerSummaryCards ledger={ledger} transactions={[paycheck]} />);
    expect(screen.queryByText(LEDGER_DETAIL_COPY.monthTransfersLabel)).toBe(
      null,
    );
  });
});
