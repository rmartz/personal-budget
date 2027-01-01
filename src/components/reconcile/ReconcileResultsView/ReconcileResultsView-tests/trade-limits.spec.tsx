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

// The sell-everything note's words around its two figures, so a test can
// tell it's absent whatever figures a wrong note would show.
const [noteStart, noteMiddle] = COPY.sellsEveryHolding({
  amount: "\0",
  stillShort: "\0",
}).split("\0");
const sellsEveryNote = () =>
  within(card()).queryByText(
    (text) =>
      text.startsWith(noteStart ?? "") && text.includes(noteMiddle ?? ""),
  );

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

  it("sells the lesser of the needed sale and the holdings' worth", () => {
    // $7,000 short, but the holdings are worth $5,000.
    renderTrade({ freeCash: -7000 });
    openWorkedFigures();
    expect(tradeRows()).toEqual([
      [COPY.ledgerTradesStep, "$0.00"],
      [COPY.plannedTrade, "$0.00"],
      [COPY.cashShortfallStep, "$7,000.00"],
      [COPY.neededSaleStep, "−$7,000.00"],
      [COPY.holdingsWorthStep, "$5,000.00"],
      [COPY.posture, "Balanced"],
      [COPY.toSell, "−$5,000.00"],
    ]);
  });

  it("caps a planned sale at the holdings' worth with no needed sale", () => {
    // The Ledgers ask to sell $8,000 of $5,000 of holdings, and no cash covers it.
    renderTrade({ freeCash: -8000, ledgerTarget: -8000 });
    openWorkedFigures();
    expect(tradeRows()).toEqual([
      [COPY.ledgerTradesStep, "−$8,000.00"],
      [COPY.plannedTrade, "−$8,000.00"],
      [COPY.holdingsWorthStep, "$5,000.00"],
      [COPY.posture, "Balanced"],
      [COPY.toSell, "−$5,000.00"],
    ]);
  });

  it.each([
    [COPY.neededSaleStep, COPY.neededSaleStepHint],
    [COPY.holdingsWorthStep, COPY.holdingsWorthStepHint],
  ])("explains the %s row", (label, hint) => {
    renderTrade({ freeCash: -7000 });
    openWorkedFigures();
    expect(termHint(getAllTerms(label)[0])).toBe(hint);
  });

  it("sells nothing when the holdings are worth nothing", () => {
    // $700 short, with no holdings to sell.
    renderTrade({ freeCash: -700, invested: 0 });
    openWorkedFigures();
    expect(tradeRows().slice(-4)).toEqual([
      [COPY.neededSaleStep, "−$700.00"],
      [COPY.holdingsWorthStep, "$0.00"],
      [COPY.posture, "Balanced"],
      [COPY.noTrade, "$0.00"],
    ]);
  });

  it("shows no holdings' worth when the holdings cover the sale", () => {
    renderTrade({ freeCash: -700 });
    openWorkedFigures();
    expect(tradeRows().map(([label]) => label)).not.toContain(
      COPY.holdingsWorthStep,
    );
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

  it("says why a shortfall sells every holding, and what's still short", () => {
    renderTrade({ freeCash: -7000 });
    expect(
      within(card()).getByText(
        COPY.sellsEveryHolding({
          amount: "$7,000.00",
          stillShort: "$2,000.00",
        }),
      ),
    ).toBeDefined();
  });

  it("has no such note when the Ledgers' sale outgrows the holdings", () => {
    // $500 short, but the Ledgers ask to sell $8,000 of $5,000 of holdings.
    renderTrade({ freeCash: -500, ledgerTarget: -8000 });
    expect(sellsEveryNote()).toBeNull();
  });

  it("says why whichever posture's sale outgrew the holdings", () => {
    // Conservative sells its $6,000 gain, but cash is $5,500 short too.
    renderTrade({
      freeCash: -5500,
      margin: 6000,
      posture: Posture.Conservative,
    });
    expect(
      within(card()).getByText(
        COPY.sellsEveryHolding({ amount: "$5,500.00", stillShort: "$500.00" }),
      ),
    ).toBeDefined();
  });

  it.each([Posture.Balanced, Posture.Conservative])(
    "has no such note when %s sells exactly what cash is short",
    (posture) => {
      // Cash is exactly $5,000 short, and the holdings are worth $5,000.
      renderTrade({ freeCash: -5000, margin: 6000, posture });
      expect(sellsEveryNote()).toBeNull();
    },
  );

  it("credits the posture, not the shortfall, for a sale it set", () => {
    // Conservative sells its $6,000 gain, more than the $5,500 shortfall.
    renderTrade({
      freeCash: -5500,
      margin: 6000,
      posture: Posture.Conservative,
    });
    openWorkedFigures();
    const terms = getAllTerms(COPY.toSell);
    expect(termHint(terms[terms.length - 1])).toBe(
      COPY.cappedByHoldings({ amount: "$5,000.00" }),
    );
  });

  it("shows a smaller planned sale dropped for the shortfall", () => {
    // Conservative plans to sell its $120 gain, but cash is $900 short.
    renderTrade({ freeCash: -900, margin: 120, posture: Posture.Conservative });
    openWorkedFigures();
    expect(tradeRows()).toContainEqual([COPY.plannedDroppedStep, "−$120.00"]);
  });

  it("has no such note for a sale the cash covers", () => {
    renderTrade({ freeCash: -700 });
    expect(sellsEveryNote()).toBeNull();
  });
});
