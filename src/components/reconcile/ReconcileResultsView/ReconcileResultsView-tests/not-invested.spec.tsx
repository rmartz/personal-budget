import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { openWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/open-worked-figures";
import {
  groupRows,
  termText,
} from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/term-text";
import { Posture } from "@/lib/firebase/schema/investments";
import {
  makeReconciliationResult,
  makeTradeBreakdown,
} from "@/lib/reconciliation/fixtures";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";

afterEach(cleanup);

/** $1,000 of the $9,180 left is the Ledgers' money not invested. */
function renderNotInvested(overrides: Partial<ReconciliationResult> = {}) {
  render(
    <ReconcileResultsView
      holdings={[]}
      posture={Posture.Balanced}
      result={makeReconciliationResult({
        trade: makeTradeBreakdown({ notInvested: 1000 }),
        unallocatedCash: 8180,
        ...overrides,
      })}
    />,
  );
}

/** The Cash card's lines above its worked figures. */
const cardRows = () =>
  Array.from(
    screen.getByRole("region", { name: COPY.cashHeading }).querySelector("dl")
      ?.children ?? [],
  ).map((row) => [
    termText(row.querySelector("dt")),
    row.querySelector("dd")?.textContent,
  ]);

describe("ReconcileResultsView — Ledger money not invested (#1368)", () => {
  it("takes it off the cash left on a line of its own", () => {
    renderNotInvested();
    expect(cardRows()).toEqual([
      [COPY.afterLedgerCash, "$9,180.00"],
      [COPY.notInvested, "$1,000.00"],
      [COPY.unallocatedCash, "$8,180.00"],
    ]);
  });

  it("takes it off after the deposits scheduled for Ledgers", () => {
    renderNotInvested({
      scheduledDeposits: { amount: 1500, stillToCome: 0 },
      unallocatedCash: 6680,
    });
    expect(cardRows()).toEqual([
      [COPY.afterLedgerCash, "$9,180.00"],
      [COPY.scheduledForLedgers, "$1,500.00"],
      [COPY.notInvested, "$1,000.00"],
      [COPY.unallocatedCash, "$6,680.00"],
    ]);
  });

  it("adds the worked figures up to the cash left before it", () => {
    renderNotInvested();
    openWorkedFigures();
    expect(groupRows(COPY.cashBreakdown).at(-1)).toEqual([
      COPY.afterLedgerCash,
      "$9,180.00",
    ]);
  });
});
