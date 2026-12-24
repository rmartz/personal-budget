import { cleanup, render, screen, within } from "@testing-library/react";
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
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";
import {
  recommendTrade,
  type TradeRecommendationInput,
} from "@/lib/reconciliation/posture-recommendation";

afterEach(cleanup);

const holdings = [{ id: "bonds", name: "Bonds" }];

function renderTrade(input: Partial<TradeRecommendationInput>) {
  const trade = recommendTrade({
    alreadyInvestedThisMonth: 0,
    freeCash: 4280,
    invested: 5000,
    ledgerTarget: 0,
    margin: 0,
    posture: Posture.Balanced,
    ...input,
  });
  const result = makeReconciliationResult({
    grossInvestmentTarget: trade.ledgerTarget ?? 0,
    holdingAllocations: [],
    holdingSales: [{ accountId: "bonds", allocatedAmount: -trade.amount }],
    recommendedInvestment: trade.amount,
    trade,
  });
  render(
    <ReconcileResultsView
      holdings={holdings}
      posture={Posture.Balanced}
      result={result}
    />,
  );
}

const tradeRows = () => groupRows(COPY.tradeBreakdown);

const card = () =>
  screen.getByRole("region", { name: COPY.investmentsHeading });

describe("ReconcileResultsView — trade limits (#1213)", () => {
  it("drops a planned buy for the cash shortfall, each as a row", () => {
    // $5,650 short before any trade, with a $450 buy planned.
    renderTrade({ freeCash: -5650, invested: 11_800, ledgerTarget: 450 });
    openWorkedFigures();
    expect(tradeRows()).toEqual([
      [COPY.ledgerTradesStep, "+$450.00"],
      [COPY.plannedTrade, "+$450.00"],
      [COPY.plannedDroppedStep, "$450.00"],
      [COPY.cashShortfallStep, "$5,650.00"],
      [COPY.posture, "Balanced"],
      [COPY.toSell, "−$5,650.00"],
    ]);
  });

  it("gives back what a sale can't raise beyond the holdings' worth", () => {
    // $7,000 short, but the holdings are worth $5,000.
    renderTrade({ freeCash: -7000 });
    openWorkedFigures();
    expect(tradeRows()).toEqual([
      [COPY.ledgerTradesStep, "$0.00"],
      [COPY.plannedTrade, "$0.00"],
      [COPY.cashShortfallStep, "$7,000.00"],
      [COPY.overHoldingsStep, "+$2,000.00"],
      [COPY.posture, "Balanced"],
      [COPY.toSell, "−$5,000.00"],
    ]);
  });

  it("takes off what a buy goes beyond the free cash", () => {
    // Only $150 of cash is free for a $500 buy.
    renderTrade({ freeCash: 150, ledgerTarget: 500 });
    openWorkedFigures();
    expect(tradeRows()).toEqual([
      [COPY.ledgerTradesStep, "+$500.00"],
      [COPY.plannedTrade, "+$500.00"],
      [COPY.beyondFreeCashStep, "$350.00"],
      [COPY.posture, "Balanced"],
      [COPY.toInvest, "+$150.00"],
    ]);
  });

  it.each([
    ["covering a shortfall", { freeCash: -7000 }, COPY.overHoldingsGapHint],
    ["with cash to spare", { ledgerTarget: -8000 }, COPY.overHoldingsStepHint],
  ])("explains the holdings' worth for a sale %s", (_name, input, hint) => {
    renderTrade(input);
    openWorkedFigures();
    const term = getAllTerms(COPY.overHoldingsStep)[0];
    expect(termHint(term)).toBe(hint);
  });

  it("says why a shortfall sells every holding", () => {
    renderTrade({ freeCash: -7000 });
    expect(
      within(card()).getByText(COPY.sellsEveryHolding({ amount: "$7,000.00" })),
    ).toBeDefined();
  });

  it("has no such note for a sale the cash covers", () => {
    renderTrade({ freeCash: -700 });
    expect(
      within(card()).queryByText(COPY.sellsEveryHolding({ amount: "$700.00" })),
    ).toBeNull();
  });
});
