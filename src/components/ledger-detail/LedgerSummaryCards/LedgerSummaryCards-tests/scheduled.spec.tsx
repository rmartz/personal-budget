import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { LedgerSummaryCards } from "@/components/ledger-detail/LedgerSummaryCards";
import { ledger } from "@/components/ledger-detail/LedgerSummaryCards/LedgerSummaryCards-tests/fixtures";

afterEach(cleanup);

describe("LedgerSummaryCards — scheduled transactions (#1157)", () => {
  it("shows the total after scheduled beside the total", () => {
    render(
      <LedgerSummaryCards
        ledger={ledger}
        transactions={[]}
        afterScheduledBalance={650}
      />,
    );
    expect(
      screen.getByText(
        LEDGER_DETAIL_COPY.afterScheduled({ amount: "$650.00" }),
      ),
    ).toBeDefined();
  });

  it("shows no total after scheduled when nothing is scheduled", () => {
    render(<LedgerSummaryCards ledger={ledger} transactions={[]} />);
    expect(screen.queryByTestId("after-scheduled")).toBeNull();
  });
});
