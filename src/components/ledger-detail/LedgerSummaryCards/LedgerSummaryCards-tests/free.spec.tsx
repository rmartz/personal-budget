import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { LedgerSummaryCards } from "@/components/ledger-detail/LedgerSummaryCards";
import { ledger } from "@/components/ledger-detail/LedgerSummaryCards/LedgerSummaryCards-tests/fixtures";
import type { Ledger } from "@/lib/types";

afterEach(cleanup);

// Nothing invested, so all free money is cash.
const cashOnly: Ledger = { ...ledger, investmentBalance: 0 };

// The whole free line as it reads, the tooltip's label included.
const freeLine = (amount: string) => {
  const { after, before, term } = LEDGER_DETAIL_COPY.available({ amount });
  return `${before}${term} ${LEDGER_DETAIL_COPY.availableHint}${after}`;
};

// The start of the overallocated line, up to its term.
const overallocatedStart = (amount: string) => {
  const { before, term } = LEDGER_DETAIL_COPY.overallocated({ amount });
  return `${before}${term}`;
};

// The text the line's tooltip sits on, without its screen-reader label.
const tooltipText = () =>
  within(screen.getByTestId("available-money")).getByRole("button").firstChild
    ?.textContent;

describe("LedgerSummaryCards — money the ledger has free", () => {
  it("says how much money the ledger has free", () => {
    render(
      <LedgerSummaryCards
        ledger={cashOnly}
        transactions={[]}
        available={250}
      />,
    );
    expect(screen.getByTestId("available-money").textContent).toBe(
      freeLine("$250.00"),
    );
  });

  it("says only what is free when the ledger holds investments", () => {
    // Money is fungible and an invested balance usually comes from a cash
    // cap the user chose, so free says nothing of investments.
    render(
      <LedgerSummaryCards
        ledger={{ ...ledger, cashBalance: 18, investmentBalance: 50 }}
        transactions={[]}
        available={30}
      />,
    );
    expect(screen.getByTestId("available-money").textContent).toBe(
      freeLine("$30.00"),
    );
  });

  it("puts the free tooltip on the word it explains, not the amount", () => {
    render(
      <LedgerSummaryCards
        ledger={cashOnly}
        transactions={[]}
        available={250}
      />,
    );
    expect(tooltipText()).toBe(
      LEDGER_DETAIL_COPY.available({ amount: "$250.00" }).term,
    );
  });

  it("puts the overallocated tooltip on the word it explains, not the amount", () => {
    render(
      <LedgerSummaryCards ledger={ledger} transactions={[]} available={-40} />,
    );
    expect(tooltipText()).toBe(
      LEDGER_DETAIL_COPY.overallocated({ amount: "$40.00" }).term,
    );
  });

  it("says nothing when no money is free", () => {
    render(
      <LedgerSummaryCards ledger={ledger} transactions={[]} available={0} />,
    );
    expect(screen.queryByTestId("available-money")).toBeNull();
  });

  it("says how far the ledger is overallocated when goals hold or owe more than it has", () => {
    render(
      <LedgerSummaryCards ledger={ledger} transactions={[]} available={-40} />,
    );
    expect(
      screen
        .getByTestId("available-money")
        .textContent.startsWith(overallocatedStart("$40.00")),
    ).toBe(true);
  });

  it("leaves an overspend to the overspent notice, not overallocation", () => {
    render(
      <LedgerSummaryCards
        ledger={{ ...ledger, cashBalance: -40 }}
        transactions={[]}
        available={-40}
      />,
    );
    expect(screen.queryByTestId("available-money")).toBeNull();
  });

  it("counts as overallocated only what goals hold beyond an overspend", () => {
    render(
      <LedgerSummaryCards
        ledger={{ ...ledger, cashBalance: -40 }}
        transactions={[]}
        available={-340}
      />,
    );
    expect(
      screen
        .getByTestId("available-money")
        .textContent.startsWith(overallocatedStart("$300.00")),
    ).toBe(true);
  });

  it("says nothing when only float dust is left", () => {
    render(
      <LedgerSummaryCards
        ledger={ledger}
        transactions={[]}
        available={-0.001}
      />,
    );
    expect(screen.queryByTestId("available-money")).toBeNull();
  });

  it("says nothing when it can't be known", () => {
    render(<LedgerSummaryCards ledger={ledger} transactions={[]} />);
    expect(screen.queryByTestId("available-money")).toBeNull();
  });
});
