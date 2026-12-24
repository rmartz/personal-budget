import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { LedgerSummaryCards } from "@/components/ledger-detail/LedgerSummaryCards";
import { makeTransaction } from "@/components/ledger-detail/LedgerSummaryCards/LedgerSummaryCards-tests/fixtures";
import { formatSignedCurrency } from "@/lib/formatters";
import type { Ledger } from "@/lib/types";

afterEach(cleanup);

// A ledger set up this month with a $2,106.16 starting balance (#1131).
const fresh: Ledger = {
  id: "ledger-1",
  name: "Fresh",
  cashBalance: 2106.16,
  investmentBalance: 0,
};
const startingBalance = makeTransaction({
  amount: 2106.16,
  description: "Starting balance",
  id: "start",
  kind: "startingBalance",
  order: "M",
});

const rowText = (label: string) =>
  screen.getByText(label).parentElement?.textContent;

describe("LedgerSummaryCards — starting balance (#1131)", () => {
  it("leaves the starting balance out of this month's deposits", () => {
    render(
      <LedgerSummaryCards ledger={fresh} transactions={[startingBalance]} />,
    );
    expect(rowText(LEDGER_DETAIL_COPY.monthDepositsLabel)).toContain("$0.00");
  });

  it("leaves the starting balance out of this month's net", () => {
    render(
      <LedgerSummaryCards ledger={fresh} transactions={[startingBalance]} />,
    );
    // No change has no direction, so the label says neither in nor out.
    expect(rowText(LEDGER_DETAIL_COPY.monthNetLabel)).toBe(
      `${LEDGER_DETAIL_COPY.monthNetLabel}$0.00`,
    );
  });

  it("still counts a real deposit made the same month", () => {
    render(
      <LedgerSummaryCards
        ledger={{ ...fresh, cashBalance: 2176.16 }}
        transactions={[startingBalance, makeTransaction({ id: "pay" })]}
      />,
    );
    expect(rowText(LEDGER_DETAIL_COPY.monthDepositsLabel)).toContain("$70.00");
  });

  it("shows no cash change for a ledger with only its starting balance", () => {
    render(
      <LedgerSummaryCards
        ledger={fresh}
        transactions={[startingBalance]}
        showSplit={true}
      />,
    );
    expect(screen.getByTestId("cash-month-change").textContent).toContain(
      LEDGER_DETAIL_COPY.monthChange(formatSignedCurrency(0)),
    );
  });
});
