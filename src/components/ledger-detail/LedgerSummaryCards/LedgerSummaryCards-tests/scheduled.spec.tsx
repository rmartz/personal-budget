import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { LedgerSummaryCards } from "@/components/ledger-detail/LedgerSummaryCards";
import { ledger } from "@/components/ledger-detail/LedgerSummaryCards/LedgerSummaryCards-tests/fixtures";

afterEach(cleanup);

describe("LedgerSummaryCards — scheduled transactions (#1157)", () => {
  it("shows a scheduled rise with a plus sign", () => {
    render(
      <LedgerSummaryCards
        ledger={ledger}
        transactions={[]}
        scheduledChange={500}
      />,
    );
    expect(
      screen.getByText(
        LEDGER_DETAIL_COPY.scheduledChange({ amount: "+$500.00" }),
      ),
    ).toBeDefined();
  });

  it("shows a scheduled fall with a true minus sign", () => {
    render(
      <LedgerSummaryCards
        ledger={ledger}
        transactions={[]}
        scheduledChange={-120}
      />,
    );
    expect(
      screen.getByText(
        LEDGER_DETAIL_COPY.scheduledChange({ amount: "−$120.00" }),
      ),
    ).toBeDefined();
  });

  it("shows no scheduled line when nothing is scheduled", () => {
    render(<LedgerSummaryCards ledger={ledger} transactions={[]} />);
    expect(screen.queryByTestId("scheduled-change")).toBeNull();
  });
});
