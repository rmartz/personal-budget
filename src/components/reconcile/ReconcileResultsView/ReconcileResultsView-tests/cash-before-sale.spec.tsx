import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { openWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/open-worked-figures";
import { groupRows } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/term-text";
import { Posture } from "@/lib/firebase/schema/investments";
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";
import {
  recommendTrade,
  type TradeRecommendationInput,
} from "@/lib/reconciliation/posture-recommendation";

afterEach(cleanup);

function renderTrade(
  input: Partial<TradeRecommendationInput>,
  isClosed = false,
) {
  const trade = recommendTrade({
    alreadyInvestedThisMonth: 0,
    freeCash: 4280,
    invested: 5000,
    ledgerTarget: 0,
    margin: 0,
    posture: Posture.Balanced,
    ...input,
  });
  render(
    <ReconcileResultsView
      holdings={[]}
      isClosed={isClosed}
      posture={trade.posture}
      result={makeReconciliationResult({
        holdingAllocations: [],
        recommendedInvestment: trade.amount,
        trade,
      })}
    />,
  );
}

const tradeRows = () => groupRows(COPY.tradeBreakdown);

describe("ReconcileResultsView — cash before a sale (#1432)", () => {
  it("says how much of a sale cash covers", () => {
    renderTrade({ ledgerTarget: -300 });
    expect(
      screen.getByText(COPY.coveredByCash({ amount: "$300.00" })),
    ).toBeDefined();
    openWorkedFigures();
    expect(tradeRows()).toContainEqual([COPY.coveredByCashStep, "+$300.00"]);
  });

  it("says how much of a buy is already held", () => {
    renderTrade({
      kept: 300,
      keptConfirmed: true,
      ledgerTarget: 300,
      margin: 300,
    });
    expect(
      screen.getByText(COPY.alreadyHeld({ amount: "$300.00" })),
    ).toBeDefined();
    openWorkedFigures();
    expect(tradeRows()).toContainEqual([COPY.alreadyHeldStep, "$300.00"]);
  });

  it("doesn't say a buy is already held when a cash shortfall sells", () => {
    renderTrade({
      freeCash: -250,
      kept: 300,
      keptConfirmed: true,
      ledgerTarget: 300,
      margin: 300,
    });
    expect(
      screen.getByText(COPY.tradeSell({ amount: "$250.00" })),
    ).toBeDefined();
    expect(
      screen.queryByText(COPY.alreadyHeld({ amount: "$300.00" })),
    ).toBeNull();
  });

  it("still lists what is already held as a step of the trade it drops", () => {
    renderTrade({
      freeCash: -250,
      kept: 300,
      keptConfirmed: true,
      ledgerTarget: 300,
      margin: 300,
    });
    openWorkedFigures();
    expect(tradeRows()).toContainEqual([COPY.alreadyHeldStep, "$300.00"]);
  });

  it("still asks for a balance when Conservative sells a gain", () => {
    renderTrade({
      kept: 300,
      ledgerTarget: 300,
      margin: 1000,
      posture: Posture.Conservative,
    });
    expect(
      screen.getByText(COPY.tradeSell({ amount: "$400.00" })),
    ).toBeDefined();
    expect(
      screen.getByText(COPY.alreadyHeldUnsure({ amount: "$300.00" })),
    ).toBeDefined();
  });

  it("says why a buy that may be held already still shows", () => {
    renderTrade({ kept: 300, ledgerTarget: 300, margin: 300 });
    expect(
      screen.getByText(COPY.alreadyHeldUnsure({ amount: "$300.00" })),
    ).toBeDefined();
  });

  it("doesn't ask for a balance once the month has closed", () => {
    renderTrade({ kept: 300, ledgerTarget: 300, margin: 300 }, true);
    expect(
      screen.getByText(COPY.alreadyHeldUnsureClosed({ amount: "$300.00" })),
    ).toBeDefined();
  });

  it("says why Conservative leaves what cash covered before", () => {
    renderTrade({ kept: 300, margin: 300, posture: Posture.Conservative });
    expect(screen.getByText(COPY.kept({ amount: "$300.00" }))).toBeDefined();
  });

  it("adds up once Conservative's sale of a gain is recorded", () => {
    renderTrade({
      alreadyInvestedThisMonth: -400,
      ledgerTarget: -300,
      margin: 400,
      posture: Posture.Conservative,
    });
    openWorkedFigures();
    expect(tradeRows()).toEqual([
      [COPY.ledgerTradesStep, "−$300.00"],
      [COPY.alreadySoldStep, "+$400.00"],
      [COPY.coveredByCashStep, "+$300.00"],
      [
        COPY.postureStep({ posture: COPY.postureLabels.conservative }),
        "−$400.00",
      ],
      [COPY.posture, COPY.postureLabels.conservative],
      [COPY.noTradeAfterRecorded, "$0.00"],
    ]);
  });
});
