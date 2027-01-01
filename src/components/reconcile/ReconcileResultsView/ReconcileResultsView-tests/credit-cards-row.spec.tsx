import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { openWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/open-worked-figures";
import {
  getAllTerms,
  groupRows,
  termHint,
} from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/term-text";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

// $5,000 of Everyday and Savings targets with $3,500 of reserves, so $1,500 of
// Bills and cards.
const result = makeReconciliationResult({
  accountTargets: [
    {
      accountId: "checking",
      float: 1000,
      holds: 0,
      pays: 800,
      target: 1800,
      tier: ReconciliationAccountTier.ShortTerm,
    },
    {
      accountId: "savings",
      float: 2500,
      holds: 700,
      pays: 0,
      target: 3200,
      tier: ReconciliationAccountTier.Reserve,
    },
  ],
});

/** The rows between the trade and the free cash. */
function heldRows(forCards?: number) {
  render(
    <ReconcileResultsView
      forCards={forCards}
      holdings={[]}
      posture={Posture.Balanced}
      result={result}
    />,
  );
  openWorkedFigures();
  const rows = groupRows(COPY.cashBreakdown);
  return rows.slice(
    2,
    rows.findIndex(([label]) => label === COPY.freeCash),
  );
}

describe("ReconcileResultsView — Bills and Credit cards rows", () => {
  it("splits Bills from what is held for credit cards", () => {
    expect(heldRows(1100.45)).toEqual([
      [COPY.bills, "$399.55"],
      [COPY.creditCards, "$1,100.45"],
      [COPY.reserves, "$3,500.00"],
    ]);
  });

  it("leaves out Credit cards when nothing is held for them", () => {
    expect(heldRows(0)).toEqual([
      [COPY.bills, "$1,500.00"],
      [COPY.reserves, "$3,500.00"],
    ]);
  });

  it("shows a negative amount with a true minus sign", () => {
    expect(heldRows(-40)).toEqual([
      [COPY.bills, "$1,540.00"],
      [COPY.creditCards, "−$40.00"],
      [COPY.reserves, "$3,500.00"],
    ]);
  });

  it("keeps one row for both when they can't be told apart", () => {
    expect(heldRows()).toEqual([
      [COPY.billsAndCards, "$1,500.00"],
      [COPY.reserves, "$3,500.00"],
    ]);
  });

  it.each([
    [COPY.bills, COPY.billsHint],
    [COPY.creditCards, COPY.creditCardsHint],
  ])("explains %s in a tooltip", (label, hint) => {
    heldRows(1100);
    expect(getAllTerms(label).map(termHint)).toEqual([hint]);
  });
});
