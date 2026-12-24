import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { LedgerSummaryCards } from "@/components/ledger-detail/LedgerSummaryCards";
import { ledger } from "@/components/ledger-detail/LedgerSummaryCards/LedgerSummaryCards-tests/fixtures";
import type { Ledger } from "@/lib/types";

afterEach(cleanup);

// Nothing invested, so all free money is cash.
const cashOnly: Ledger = { ...ledger, investmentBalance: 0 };

describe("LedgerSummaryCards — money the ledger has free", () => {
  it("says how much money the ledger has free", () => {
    render(
      <LedgerSummaryCards
        ledger={cashOnly}
        transactions={[]}
        available={250}
      />,
    );
    // The whole line, so the invested wording can't pass for it.
    expect(screen.getByTestId("available-money").textContent).toBe(
      `${LEDGER_DETAIL_COPY.available("$250.00")} ${LEDGER_DETAIL_COPY.availableHint}`,
    );
  });

  it("counts all of free as invested when cash is below zero", () => {
    render(
      <LedgerSummaryCards
        ledger={{ ...ledger, cashBalance: -40, investmentBalance: 100 }}
        transactions={[]}
        available={60}
      />,
    );
    expect(
      screen.getByTestId("available-money").textContent.startsWith(
        LEDGER_DETAIL_COPY.availableInvested({
          amount: "$60.00",
          invested: "$60.00",
        }),
      ),
    ).toBe(true);
  });

  it("says how much of the free money is invested", () => {
    // The audit's ledger (#1228): $18 cash, $50 invested, Parking holds
    // $38, so all $30 free is invested.
    render(
      <LedgerSummaryCards
        ledger={{ ...ledger, cashBalance: 18, investmentBalance: 50 }}
        transactions={[]}
        available={30}
      />,
    );
    expect(
      screen.getByTestId("available-money").textContent.startsWith(
        LEDGER_DETAIL_COPY.availableInvested({
          amount: "$30.00",
          invested: "$30.00",
        }),
      ),
    ).toBe(true);
  });

  it("says the amount once when all the free money is invested", () => {
    render(
      <LedgerSummaryCards
        ledger={{ ...ledger, cashBalance: 18, investmentBalance: 50 }}
        transactions={[]}
        available={30}
      />,
    );
    expect(
      screen.getByTestId("available-money").textContent.split("$30.00").length,
    ).toBe(2);
  });

  it("says spending all the free money means selling investments", () => {
    render(
      <LedgerSummaryCards
        ledger={{ ...ledger, cashBalance: 18, investmentBalance: 50 }}
        transactions={[]}
        available={30}
      />,
    );
    expect(
      screen
        .getByTestId("available-money")
        .textContent.includes(LEDGER_DETAIL_COPY.availableInvestedHint),
    ).toBe(true);
  });

  it("counts only the invested money as invested when free is more", () => {
    render(
      <LedgerSummaryCards
        ledger={{ ...ledger, cashBalance: 900, investmentBalance: 50 }}
        transactions={[]}
        available={250}
      />,
    );
    expect(
      screen.getByTestId("available-money").textContent.startsWith(
        LEDGER_DETAIL_COPY.availableInvested({
          amount: "$250.00",
          invested: "$50.00",
        }),
      ),
    ).toBe(true);
  });

  it("says nothing of investments when the free money is all cash", () => {
    render(
      <LedgerSummaryCards
        ledger={cashOnly}
        transactions={[]}
        available={250}
      />,
    );
    expect(
      screen
        .getByTestId("available-money")
        .textContent.includes(LEDGER_DETAIL_COPY.availableInvestedHint),
    ).toBe(false);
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
        .textContent.startsWith(LEDGER_DETAIL_COPY.overallocated("$40.00")),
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
        .textContent.startsWith(LEDGER_DETAIL_COPY.overallocated("$300.00")),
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
