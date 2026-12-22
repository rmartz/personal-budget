import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { openWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/open-worked-figures";
import { Posture } from "@/lib/firebase/schema/investments";
import {
  recommendTrade,
  type TradeRecommendationInput,
} from "@/lib/reconciliation/posture-recommendation";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";

afterEach(cleanup);

// $9,000 in the accounts, Everyday and Savings targets of $4,600 and $120 of
// ledger cash, a $175 buy and $4,105 unallocated.
function makeResult(
  overrides: Partial<ReconciliationResult> = {},
): ReconciliationResult {
  return {
    cashBalances: { longTerm: 5000, reserve: 1000, shortTerm: 3000 },
    cashGap: 0,
    grossInvestmentTarget: 210,
    holdingAllocations: [],
    investmentMargin: 35,
    ledgerCash: 120,
    recommendedInvestment: 175,
    tierTargets: { longTerm: 4225, reserve: 2000, shortTerm: 2600 },
    tierTransfers: [],
    unallocatedCash: 4105,
    ...overrides,
  };
}

function renderResult(
  result: ReconciliationResult,
  posture = Posture.Balanced,
) {
  render(
    <ReconcileResultsView holdings={[]} posture={posture} result={result} />,
  );
}

const card = (name: string) => screen.getByRole("region", { name });

// A card's outcome, its first row: label and amount.
function outcome(name: string): [string, string] {
  const row = card(name).querySelector("dl > div");
  return [
    row?.querySelector("dt")?.textContent ?? "",
    row?.querySelector("dd")?.textContent ?? "",
  ];
}

function tradeRows(): [string, string][] {
  const group = screen.getByRole("group", { name: COPY.tradeBreakdown });
  return Array.from(group.querySelectorAll("dl > div")).map((row) => [
    row.querySelector("dt")?.textContent ?? "",
    row.querySelector("dd")?.textContent ?? "",
  ]);
}

function withTrade(input: Partial<TradeRecommendationInput>) {
  const trade = recommendTrade({
    alreadyInvestedThisMonth: 0,
    freeCash: 4280,
    invested: 5000,
    ledgerTarget: 0,
    margin: 0,
    posture: Posture.Balanced,
    ...input,
  });
  return makeResult({ recommendedInvestment: trade.amount, trade });
}

describe("ReconcileResultsView — Investments card", () => {
  it("leads with the amount to invest in a buy month", () => {
    renderResult(makeResult());
    expect(outcome(COPY.investmentsHeading)).toEqual([
      COPY.toInvest,
      "$175.00",
    ]);
  });

  it("leads with the amount to sell in a sell month", () => {
    renderResult(makeResult({ recommendedInvestment: -300 }));
    expect(outcome(COPY.investmentsHeading)).toEqual([COPY.toSell, "$300.00"]);
  });

  it("says there is no trade in a month without one", () => {
    renderResult(makeResult({ recommendedInvestment: 0 }));
    expect(outcome(COPY.investmentsHeading)).toEqual([COPY.noTrade, ""]);
  });

  it("keeps its worked figures collapsed until opened", () => {
    renderResult(makeResult());
    expect(
      within(card(COPY.investmentsHeading)).queryByText(COPY.posture),
    ).toBeNull();
  });

  it("adds the trade up from the ledgers' trades and the posture", () => {
    renderResult(
      withTrade({
        alreadyInvestedThisMonth: 50,
        ledgerTarget: 400,
        margin: 120,
        posture: Posture.Conservative,
      }),
      Posture.Conservative,
    );
    openWorkedFigures();
    expect(tradeRows()).toEqual([
      [COPY.ledgerTradesStep, "+$400.00"],
      [COPY.alreadyInvestedStep, "−$50.00"],
      [COPY.postureStep({ posture: "Conservative" }), "−$120.00"],
      [COPY.toInvest, "+$230.00"],
    ]);
  });

  it("adds a sale up from the cash shortfall it covers", () => {
    renderResult(withTrade({ freeCash: -500 }));
    openWorkedFigures();
    expect(tradeRows()).toEqual([
      [COPY.ledgerTradesStep, "$0.00"],
      [COPY.cashShortfallStep, "−$500.00"],
      [COPY.toSell, "−$500.00"],
    ]);
  });

  it("shows the ledgers' trades once, as the first step, when the steps show", () => {
    renderResult(withTrade({ ledgerTarget: 400 }));
    openWorkedFigures();
    expect(
      within(card(COPY.investmentsHeading)).getAllByText(COPY.ledgerTradesStep),
    ).toHaveLength(1);
  });

  it("shows the ledgers' trades among the figures for a month with no steps", () => {
    renderResult(makeResult());
    openWorkedFigures();
    expect(
      within(card(COPY.investmentsHeading))
        .getByText(COPY.ledgerTradesStep)
        .parentElement?.querySelector("dd")?.textContent,
    ).toBe("+$210.00");
  });

  it("shows no trade steps for a month that stored none", () => {
    renderResult(makeResult());
    openWorkedFigures();
    expect(
      screen.queryByRole("group", { name: COPY.tradeBreakdown }),
    ).toBeNull();
  });
});

// $8,825 of targets, after a $175 buy, from $8,000 of cash.
function renderGap() {
  renderResult(
    makeResult({
      cashBalances: { longTerm: 4000, reserve: 1000, shortTerm: 3000 },
      cashGap: 1000,
      unallocatedCash: 0,
    }),
  );
}

describe("ReconcileResultsView — Cash card", () => {
  it("leads with the unallocated cash in a surplus month", () => {
    renderResult(makeResult());
    expect(outcome(COPY.cashHeading)).toEqual([
      COPY.unallocatedCash,
      "$4,105.00",
    ]);
  });

  it("leads with a negative cash gap in a gap month", () => {
    renderGap();
    expect(outcome(COPY.cashHeading)[1]).toBe("−$1,000.00");
  });

  it("labels a gap month's outcome Cash gap", () => {
    renderGap();
    expect(outcome(COPY.cashHeading)[0]).toContain(COPY.cashGap);
  });

  it("shows a gap's amount in the amber of a warning", () => {
    renderGap();
    expect(
      card(COPY.cashHeading).querySelector("dl > div > dd")?.className,
    ).toContain("text-amber-700");
  });

  it("names its worked figures for the card", () => {
    renderResult(makeResult());
    expect(
      screen.getByRole("button", {
        name: `${COPY.workedFigures} ${COPY.cashHeading}`,
      }),
    ).toBeDefined();
  });

  it("keeps the rows that add up to it collapsed until opened", () => {
    renderResult(makeResult());
    expect(
      screen.queryByRole("group", { name: COPY.cashBreakdown }),
    ).toBeNull();
  });
});
