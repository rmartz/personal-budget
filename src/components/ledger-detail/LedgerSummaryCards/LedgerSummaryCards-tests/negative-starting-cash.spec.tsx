import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { LedgerSummaryCards } from "@/components/ledger-detail/LedgerSummaryCards";
import { makeTransaction } from "@/components/ledger-detail/LedgerSummaryCards/LedgerSummaryCards-tests/fixtures";
import type { Ledger } from "@/lib/types";

afterEach(cleanup);

// A ledger that started this month owing $250 in cash, with $400 invested
// (#1155).
const owing: Ledger = {
  id: "ledger-1",
  name: "Owing",
  cashBalance: -250,
  investmentBalance: 400,
};
const startingBalance = makeTransaction({
  amount: 150,
  description: "Starting balance",
  id: "start",
  investedAmount: 400,
  kind: "startingBalance",
  order: "M",
});

const percentOf = (label: string) =>
  screen.getByText(label).parentElement?.querySelector("p.text-lg")
    ?.textContent;

describe("LedgerSummaryCards — negative starting cash (#1155)", () => {
  it("shows no share of the split for cash below zero", () => {
    render(
      <LedgerSummaryCards
        ledger={owing}
        transactions={[startingBalance]}
        showSplit={true}
      />,
    );
    expect(percentOf(LEDGER_DETAIL_COPY.splitCashLabel)).toBe("0%");
  });

  it("gives the investments the whole split", () => {
    render(
      <LedgerSummaryCards
        ledger={owing}
        transactions={[startingBalance]}
        showSplit={true}
      />,
    );
    expect(percentOf(LEDGER_DETAIL_COPY.splitInvestmentLabel)).toBe("100%");
  });

  it("gives investments below zero no share of the split", () => {
    render(
      <LedgerSummaryCards
        ledger={{ ...owing, cashBalance: 500, investmentBalance: -100 }}
        transactions={[]}
        showSplit={true}
      />,
    );
    expect(percentOf(LEDGER_DETAIL_COPY.splitCashLabel)).toBe("100%");
  });

  it("says how far investments are below zero", () => {
    render(
      <LedgerSummaryCards
        ledger={{ ...owing, cashBalance: 500, investmentBalance: -100 }}
        transactions={[]}
      />,
    );
    expect(screen.getByTestId("invested-below-zero-notice").textContent).toBe(
      LEDGER_DETAIL_COPY.investedBelowZeroNotice("$100.00"),
    );
  });

  it("says how far cash is below zero", () => {
    render(
      <LedgerSummaryCards ledger={owing} transactions={[startingBalance]} />,
    );
    expect(screen.getByTestId("overspent-notice").textContent).toBe(
      LEDGER_DETAIL_COPY.overspentNotice("$250.00"),
    );
  });
});
