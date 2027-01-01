import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileClosedMonthView } from "@/components/reconcile/ReconcileClosedMonthView";
import { RECONCILE_CLOSED_MONTH_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileClosedMonthView.copy";
import { RECONCILE_MISSING_INPUTS_VIEW_COPY } from "@/components/reconcile/ReconcileMissingInputsView.copy";
import { RECONCILE_RESULTS_VIEW_COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { openWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/open-worked-figures";
import { groupRows } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/term-text";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  makeClosedMonth,
  makeReconciliationResult,
} from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

const closedWithoutResult = makeClosedMonth({
  accounts: [{ id: "account-a", name: "Old Checking" }],
  outcome: {
    completeness: { isComplete: false, missingAccountIds: ["account-a"] },
    estimatedExpenseIds: [],
    holdingsNeeded: false,
    missingCardIds: [],
    missingHoldingIds: [],
    result: undefined,
  },
});

// $2,000 of targets with $1,000 of reserves, so $1,000 of Bills and cards.
function renderClosedWithBill(amount: number) {
  const base = makeClosedMonth();
  render(
    <ReconcileClosedMonthView
      closed={{
        ...base,
        expenses: [{ amount, estimated: false, id: "rent", name: "Rent" }],
        outcome: {
          ...base.outcome,
          result: makeReconciliationResult({
            accountTargets: [
              {
                accountId: "account-a",
                float: 1000,
                holds: 250,
                pays: 750,
                target: 2000,
                tier: ReconciliationAccountTier.ShortTerm,
              },
            ],
            tierTargets: { longTerm: 11180, reserve: 0, shortTerm: 2000 },
          }),
        },
      }}
      month="2026-11"
    />,
  );
  openWorkedFigures();
  return groupRows(RECONCILE_RESULTS_VIEW_COPY.cashBreakdown);
}

describe("ReconcileClosedMonthView", () => {
  it("splits Bills and cards when the rows it kept add up to its result", () => {
    // The Rewards Card's $730 and a $270 Bill.
    const rows = renderClosedWithBill(270);
    expect(rows).toContainEqual([RECONCILE_RESULTS_VIEW_COPY.bills, "$270.00"]);
    expect(rows).toContainEqual([
      RECONCILE_RESULTS_VIEW_COPY.creditCards,
      "$730.00",
    ]);
  });

  it("keeps one row for both when the rows it kept don't add up", () => {
    expect(renderClosedWithBill(300)).toContainEqual([
      RECONCILE_RESULTS_VIEW_COPY.billsAndCards,
      "$1,000.00",
    ]);
  });

  it("says a month whose figures can't be shown has ended", () => {
    render(<ReconcileClosedMonthView isUnshowable month="2026-10" />);
    expect(screen.getByText(COPY.unshowable("October 2026"))).toBeDefined();
  });

  it("says it closed without a result rather than asking for inputs", () => {
    render(
      <ReconcileClosedMonthView closed={closedWithoutResult} month="2026-11" />,
    );
    expect(
      screen.getByText(RECONCILE_MISSING_INPUTS_VIEW_COPY.closed.heading),
    ).toBeDefined();
  });

  it("says nothing was entered for an ended month without a snapshot", () => {
    render(<ReconcileClosedMonthView month="2026-10" />);
    expect(screen.getByText(COPY.nothingEntered("October 2026"))).toBeDefined();
  });

  it("names what was missing when it closed without a result", () => {
    render(
      <ReconcileClosedMonthView closed={closedWithoutResult} month="2026-11" />,
    );
    // The inputs list it too, with "Not entered".
    expect(
      screen
        .getAllByRole("list", {
          name: RECONCILE_MISSING_INPUTS_VIEW_COPY.accountsLabel,
        })
        .map((list) => list.textContent),
    ).toContain("Old Checking");
  });
});
