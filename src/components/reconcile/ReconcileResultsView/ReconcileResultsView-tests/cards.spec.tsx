import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { openWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/open-worked-figures";
import {
  groupRows,
  termHint,
  termText,
  termValue,
} from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/term-text";
import { Posture } from "@/lib/firebase/schema/investments";
import { makeTradeBreakdown } from "@/lib/reconciliation/fixtures";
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
    termText(row?.querySelector("dt")),
    termText(row?.querySelector("dd")),
  ];
}

const ledgersLabel = COPY.ledgerTradesStep;

// The tooltip on the trade's outcome, the last of its rows.
const outcomeHint = () =>
  termHint(
    Array.from(
      screen
        .getByRole("group", { name: COPY.tradeBreakdown })
        .querySelectorAll("dt"),
    ).at(-1),
  );

const marginRows = () => groupRows(COPY.marginBreakdown);
const tradeRows = () => groupRows(COPY.tradeBreakdown);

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
      COPY.tradeThisMonth,
      COPY.tradeBuy({ amount: "$175.00" }),
    ]);
  });

  it("leads with the amount to sell in a sell month", () => {
    renderResult(makeResult({ recommendedInvestment: -300 }));
    expect(outcome(COPY.investmentsHeading)).toEqual([
      COPY.tradeThisMonth,
      COPY.tradeSell({ amount: "$300.00" }),
    ]);
  });

  it("says there is no trade in a month without one", () => {
    renderResult(makeResult({ recommendedInvestment: 0 }));
    expect(outcome(COPY.investmentsHeading)).toEqual([
      COPY.tradeThisMonth,
      COPY.noTrade,
    ]);
  });

  it("says no further trade is needed once the month's trades cover it", () => {
    renderResult(
      makeResult({
        recommendedInvestment: 0,
        trade: makeTradeBreakdown({
          alreadyInvestedThisMonth: -9778,
          amount: 0,
        }),
      }),
    );
    expect(outcome(COPY.investmentsHeading)).toEqual([
      COPY.tradeThisMonth,
      COPY.noTradeAfterRecorded,
    ]);
  });

  it("doesn't bold no further trade", () => {
    renderResult(
      makeResult({
        recommendedInvestment: 0,
        trade: makeTradeBreakdown({
          alreadyInvestedThisMonth: -9778,
          amount: 0,
        }),
      }),
    );
    const result = card(COPY.investmentsHeading).querySelector("dl dd");
    expect(result?.classList.contains("font-semibold")).toBe(false);
  });

  it("bolds a trade left to make", () => {
    renderResult(makeResult({ recommendedInvestment: -300 }));
    const result = card(COPY.investmentsHeading).querySelector("dl dd");
    expect(result?.classList.contains("font-semibold")).toBe(true);
  });

  it("says what no further trade means", () => {
    renderResult(
      makeResult({
        recommendedInvestment: 0,
        trade: makeTradeBreakdown({
          alreadyInvestedThisMonth: -9778,
          amount: 0,
        }),
      }),
    );
    expect(
      within(card(COPY.investmentsHeading)).getByText(
        COPY.noTradeAfterRecordedHint,
      ),
    ).toBeDefined();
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
      [ledgersLabel, "+$400.00"],
      [COPY.alreadyInvestedStep, "$50.00"],
      [COPY.postureStep({ posture: "Conservative" }), "−$120.00"],
      [COPY.posture, "Conservative"],
      [COPY.toInvest, "+$230.00"],
    ]);
  });

  it("holds a planned buy to the raw cash shortfall, named in the outcome's tooltip", () => {
    renderResult(withTrade({ freeCash: -500, ledgerTarget: 600 }));
    openWorkedFigures();
    expect(tradeRows()).toEqual([
      [ledgersLabel, "+$600.00"],
      [COPY.plannedTrade, "+$600.00"],
      [COPY.plannedDroppedStep, "$600.00"],
      [COPY.cashShortfallStep, "$500.00"],
      [COPY.posture, "Balanced"],
      [COPY.toSell, "−$500.00"],
    ]);
    expect(outcomeHint()).toBe(COPY.setByCashShortfall({ amount: "$500.00" }));
  });

  it("holds a sale to the holdings' worth, named in the outcome's tooltip", () => {
    renderResult(
      withTrade({ freeCash: -800, invested: 300, ledgerTarget: -800 }),
    );
    openWorkedFigures();
    expect(outcomeHint()).toBe(COPY.cappedByHoldings({ amount: "$300.00" }));
  });

  it("names both the shortfall and the holdings' worth when both set a sale", () => {
    renderResult(
      withTrade({ freeCash: -900, invested: 500, ledgerTarget: 600 }),
    );
    openWorkedFigures();
    expect(outcomeHint()).toBe(
      COPY.cappedByHoldingsAfterShortfall({
        amount: "$500.00",
        shortfall: "$900.00",
      }),
    );
  });

  it("says there are no holdings to sell rather than a $0.00 worth", () => {
    renderResult(
      withTrade({ freeCash: -800, invested: 0, ledgerTarget: -800 }),
    );
    openWorkedFigures();
    expect(outcomeHint()).toBe(COPY.noHoldingsToSell);
  });

  it("says no cash is free rather than $0.00 of it", () => {
    renderResult(withTrade({ freeCash: 0, ledgerTarget: 600 }));
    openWorkedFigures();
    expect(outcomeHint()).toBe(COPY.noFreeCash);
  });

  it("says how much of a sale cash covers (#1432)", () => {
    renderResult(withTrade({ ledgerTarget: -300 }));
    expect(
      screen.getByText(COPY.coveredByCash({ amount: "$300.00" })),
    ).toBeDefined();
    openWorkedFigures();
    expect(tradeRows()).toContainEqual([COPY.coveredByCashStep, "+$300.00"]);
  });

  it("says how much of a buy is already invested (#1432)", () => {
    renderResult(
      withTrade({
        kept: 300,
        keptConfirmed: true,
        ledgerTarget: 300,
        margin: 300,
      }),
    );
    expect(
      screen.getByText(COPY.alreadyHeld({ amount: "$300.00" })),
    ).toBeDefined();
    openWorkedFigures();
    expect(tradeRows()).toContainEqual([COPY.alreadyHeldStep, "−$300.00"]);
  });

  it("shows the ledgers' trades and the posture for a month with no steps", () => {
    renderResult(makeResult(), Posture.Aggressive);
    openWorkedFigures();
    expect(tradeRows()).toEqual([
      [ledgersLabel, "+$210.00"],
      [COPY.posture, "Aggressive"],
    ]);
  });

  it("adds the margin up from the holdings and the ledgers' invested balances", () => {
    renderResult(
      makeResult({ holdingsTotal: 10_000, ledgerInvestedTotal: 9965 }),
    );
    openWorkedFigures();
    expect(marginRows()).toEqual([
      [COPY.investmentValue, "$10,000.00"],
      [COPY.investedInLedgers, "$9,965.00"],
      [COPY.investmentMargin, "+$35.00"],
    ]);
  });

  it("shows the margin alone for a month closed without the totals", () => {
    renderResult(makeResult());
    openWorkedFigures();
    expect(
      screen.queryByRole("group", { name: COPY.marginBreakdown }),
    ).toBeNull();
    expect(termValue(COPY.investmentMargin)).toBe("+$35.00");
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

describe("ReconcileResultsView — row labels", () => {
  it.each([
    [
      "a buy month",
      makeResult({ holdingsTotal: 10_000, ledgerInvestedTotal: 9965 }),
    ],
    [
      "a capped sale",
      withTrade({ freeCash: -900, invested: 500, ledgerTarget: 600 }),
    ],
  ])("explain where every figure comes from in %s", (_name, result) => {
    renderResult(result);
    openWorkedFigures();
    const terms = [
      ...card(COPY.investmentsHeading).querySelectorAll("dt"),
      ...card(COPY.cashHeading).querySelectorAll("dt"),
    ];
    expect(terms.filter((term) => termHint(term) === "").map(termText)).toEqual(
      [],
    );
  });
});
