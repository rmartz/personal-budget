import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { openWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/open-worked-figures";
import { termText } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/term-text";
import { Posture } from "@/lib/firebase/schema/investments";
import {
  recommendTrade,
  type TradeRecommendationInput,
} from "@/lib/reconciliation/posture-recommendation";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";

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
  const result: ReconciliationResult = {
    cashBalances: { longTerm: 0, reserve: 1000, shortTerm: 3000 },
    cashGap: 0,
    grossInvestmentTarget: trade.ledgerTarget ?? 0,
    holdingAllocations: [],
    holdingSales: [{ accountId: "bonds", allocatedAmount: -trade.amount }],
    investmentMargin: 0,
    ledgerCash: 0,
    recommendedInvestment: trade.amount,
    tierTargets: { longTerm: 0, reserve: 1000, shortTerm: 3000 },
    tierTransfers: [],
    trade,
    unallocatedCash: 0,
  };
  render(
    <ReconcileResultsView
      holdings={holdings}
      posture={Posture.Balanced}
      result={result}
    />,
  );
}

function tradeRows(): [string, string][] {
  const group = screen.getByRole("group", { name: COPY.tradeBreakdown });
  return Array.from(group.querySelectorAll("dl > div")).map((row) => [
    termText(row.querySelector("dt")),
    row.querySelector("dd")?.textContent ?? "",
  ]);
}

const card = () =>
  screen.getByRole("region", { name: COPY.investmentsHeading });

describe("ReconcileResultsView — trade limits (#1213)", () => {
  it("shows the cash a planned buy would leave short as a row", () => {
    // $5,650 short before any trade, with a $450 buy planned.
    renderTrade({ freeCash: -5650, invested: 11_800, ledgerTarget: 450 });
    openWorkedFigures();
    expect(tradeRows()).toEqual([
      [COPY.ledgerTradesStep, "+$450.00"],
      [COPY.plannedTrade, "+$450.00"],
      [COPY.cashShortStep, "$6,100.00"],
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
      [COPY.cashShortStep, "$7,000.00"],
      [COPY.overHoldingsStep, "+$2,000.00"],
      [COPY.posture, "Balanced"],
      [COPY.toSell, "−$5,000.00"],
    ]);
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
