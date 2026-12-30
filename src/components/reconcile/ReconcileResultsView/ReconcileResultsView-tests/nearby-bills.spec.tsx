import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { Posture } from "@/lib/firebase/schema/investments";
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

/** The Cash card's text with these amounts left for the nearby Bills. */
function cashCardText(stillToCome: number, invested?: number) {
  render(
    <ReconcileResultsView
      holdings={[]}
      posture={Posture.Balanced}
      result={makeReconciliationResult({
        nearbyBills: {
          held: [],
          ...(invested !== undefined && { invested }),
          stillToCome,
        },
      })}
    />,
  );
  return screen.getByRole("region", { name: COPY.cashHeading }).textContent;
}

describe("ReconcileResultsView — Bills just outside the month (#1360)", () => {
  it("says what is still to come for them", () => {
    expect(cashCardText(400)).toContain(
      COPY.nearbyStillToCome({ amount: "$400.00" }),
    );
  });

  it("says what their Ledgers have invested", () => {
    const text = cashCardText(0, 400);
    expect(text).toContain(COPY.nearbyInvested({ amount: "$400.00" }));
    expect(text).not.toContain(COPY.nearbyStillToCome({ amount: "$0.00" }));
  });

  it("says nothing once they are covered", () => {
    expect(cashCardText(0)).not.toContain(
      COPY.nearbyStillToCome({ amount: "$0.00" }),
    );
  });
});
