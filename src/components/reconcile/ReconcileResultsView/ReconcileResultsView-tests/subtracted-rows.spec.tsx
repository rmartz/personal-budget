import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileCashBreakdown } from "@/components/reconcile/ReconcileResultsView/ReconcileCashBreakdown";
import { ReconcileMarginBreakdown } from "@/components/reconcile/ReconcileResultsView/ReconcileMarginBreakdown";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { termText } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/term-text";
import { ReconcileTradeBreakdown } from "@/components/reconcile/ReconcileResultsView/ReconcileTradeBreakdown";
import { Posture } from "@/lib/firebase/schema/investments";
import { makeTradeBreakdown } from "@/lib/reconciliation/fixtures";
import type { TradeSteps } from "@/lib/reconciliation/trade-steps";

afterEach(cleanup);

// A row's amount and whether it is marked as taken away.
function row(label: string): [string, boolean] {
  const term = Array.from(screen.getAllByRole("term")).find(
    (t) => termText(t) === label,
  );
  return [
    term?.parentElement?.querySelector("dd")?.textContent ?? "",
    term?.querySelector("[data-operator]") != null,
  ];
}

function renderSteps(
  alreadyInvested: number,
  overrides: Partial<TradeSteps> = {},
) {
  const steps: TradeSteps = {
    alreadyInvested,
    amount: 400 + alreadyInvested,
    beyondFreeCash: 0,
    buyAlreadyHeld: 0,
    cashShortfall: 0,
    ledgers: 400,
    needed: 400 + alreadyInvested,
    planned: 400 + alreadyInvested,
    plannedDropped: 0,
    posture: 0,
    postureUsed: Posture.Balanced,
    saleAlreadyInCash: 0,
    saleCovered: 0,
    ...overrides,
  };
  render(
    <ReconcileTradeBreakdown
      ledgerTrades={400}
      posture={Posture.Balanced}
      steps={steps}
    />,
  );
}

function renderMargin(ledgerInvestedTotal: number, invested: number) {
  render(
    <ReconcileMarginBreakdown
      result={{
        holdingsTotal: 10_000,
        investmentMargin: 10_000 - ledgerInvestedTotal - invested,
        ledgerInvestedTotal,
        trade: makeTradeBreakdown({ alreadyInvestedThisMonth: invested }),
      }}
    />,
  );
}

describe("ReconcileResultsView — subtracted rows", () => {
  it("shows a buy on the cash worksheet as a positive amount taken away", () => {
    render(
      <ReconcileCashBreakdown
        breakdown={{
          accountCash: 9000,
          expensesAndReserves: 4600,
          freeCash: 4225,
          ledgerCash: 120,
          remainder: { amount: 4105, kind: "unallocated" },
          trade: { amount: 175, kind: "buy" },
          unallocated: 4105,
        }}
      />,
    );
    expect(row(COPY.toInvestments)).toEqual(["$175.00", true]);
  });

  it("shows a sale on the cash worksheet as added, unmarked", () => {
    render(
      <ReconcileCashBreakdown
        breakdown={{
          accountCash: 9000,
          expensesAndReserves: 4600,
          freeCash: 4480,
          ledgerCash: 120,
          remainder: { amount: 4360, kind: "unallocated" },
          trade: { amount: 80, kind: "sell" },
          unallocated: 4360,
        }}
      />,
    );
    expect(row(COPY.fromInvestments)).toEqual(["+$80.00", false]);
  });

  describe("on the investment margin", () => {
    it("shows the ledgers' invested balances as a positive amount taken away", () => {
      renderMargin(9965, 0);
      expect(row(COPY.investedInLedgers)).toEqual(["$9,965.00", true]);
    });

    it("shows ledgers' invested balances below zero with their own sign", () => {
      renderMargin(-250, 0);
      expect(row(COPY.investedInLedgers)).toEqual(["−$250.00", true]);
    });

    it("shows what was invested this month as a positive amount taken away", () => {
      renderMargin(9000, 300);
      expect(row(COPY.alreadyInvestedStep)).toEqual(["$300.00", true]);
    });

    it("adds a sale earlier in the month back, as a positive amount (#1080)", () => {
      renderMargin(9000, -300);
      expect(row(COPY.alreadySoldStep)).toEqual(["$300.00", false]);
    });

    it("leaves the holdings' worth unmarked", () => {
      renderMargin(9000, 300);
      expect(row(COPY.investmentValue)).toEqual(["$10,000.00", false]);
    });
  });

  describe("on the trade steps", () => {
    it("shows what was invested this month as a positive amount taken off the buy", () => {
      renderSteps(-50);
      expect(row(COPY.alreadyInvestedStep)).toEqual(["$50.00", true]);
    });

    it("shows a sale earlier in the month taking a sale down (#1080)", () => {
      renderSteps(75);
      expect(row(COPY.alreadySoldStep)).toEqual(["+$75.00", false]);
    });

    it("shows what is already held as a positive amount taken off the buy", () => {
      renderSteps(0, { amount: 100, buyAlreadyHeld: -300 });
      expect(row(COPY.alreadyHeldStep)).toEqual(["$300.00", true]);
    });

    it("shows what is already in cash taking a sale down (#1368)", () => {
      renderSteps(0, { amount: -300, ledgers: -500, saleAlreadyInCash: 200 });
      expect(row(COPY.alreadyInCashStep)).toEqual(["+$200.00", false]);
    });

    it("keeps the ledgers' trades signed and unmarked", () => {
      renderSteps(-50);
      expect(row(COPY.ledgerTradesStep)).toEqual(["+$400.00", false]);
    });
  });
});
