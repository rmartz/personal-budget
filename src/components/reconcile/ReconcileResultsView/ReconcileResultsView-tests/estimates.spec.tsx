import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { Posture } from "@/lib/firebase/schema/investments";
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

function renderView(estimatedBillCount?: number) {
  render(
    <ReconcileResultsView
      estimatedBillCount={estimatedBillCount}
      holdings={[]}
      posture={Posture.Balanced}
      result={makeReconciliationResult()}
    />,
  );
}

describe("ReconcileResultsView — estimated expenses", () => {
  it("says how many expenses are estimated", () => {
    renderView(3);
    expect(screen.getByText(COPY.estimatedExpenses(3))).toBeDefined();
  });

  it("names a single estimated expense in the singular", () => {
    expect(COPY.estimatedExpenses(1)).toBe("Includes 1 estimated expense");
  });

  it("says nothing when no expense is estimated", () => {
    renderView(0);
    expect(screen.queryByText(/estimated expense/)).toBeNull();
  });

  it("says nothing by default", () => {
    renderView();
    expect(screen.queryByText(/estimated expense/)).toBeNull();
  });
});
