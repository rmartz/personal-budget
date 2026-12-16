import { describe, expect, it } from "vitest";

import {
  makeInvestmentAccount,
  makeLedgerMonthFigures,
  makeReconciliationResult,
  makeTradeBreakdown,
} from "@/lib/reconciliation/fixtures";
import {
  computeInvestmentsSummary,
  type InvestmentsSummaryInput,
} from "@/lib/reconciliation/investments-summary";

function summaryOf(overrides: Partial<InvestmentsSummaryInput> = {}) {
  return computeInvestmentsSummary({
    accounts: [],
    ledgerFigures: [],
    result: undefined,
    ...overrides,
  });
}

describe("computeInvestmentsSummary — ledger totals", () => {
  const ledgerFigures = [
    makeLedgerMonthFigures({
      investmentBalance: 800,
      monthlyInvestmentTarget: 200,
    }),
    makeLedgerMonthFigures({
      investmentBalance: 750,
      ledgerId: "ledger-2",
      monthlyInvestmentTarget: -150,
    }),
  ];

  it("sums every ledger's investment portion", () => {
    expect(summaryOf({ ledgerFigures }).totalInvested).toBe(1550);
  });

  it("sums positive ledger targets as buys", () => {
    expect(summaryOf({ ledgerFigures }).buysTotal).toBe(200);
  });

  it("sums negative ledger targets as sells", () => {
    expect(summaryOf({ ledgerFigures }).sellsTotal).toBe(150);
  });

  it("recommends nothing without a result", () => {
    expect(summaryOf({ ledgerFigures }).recommendation).toBeUndefined();
  });
});

describe("computeInvestmentsSummary — recommendation", () => {
  it("takes the recommended amount from the result", () => {
    expect(
      summaryOf({
        ledgerFigures: [
          makeLedgerMonthFigures({ monthlyInvestmentTarget: 900 }),
        ],
        result: makeReconciliationResult({ recommendedInvestment: -240 }),
      }).recommendation,
    ).toMatchObject({ recommendedAmount: -240 });
  });

  it("takes the trade breakdown from the result", () => {
    const trade = makeTradeBreakdown({ amount: -240, ledgerTarget: -240 });
    expect(
      summaryOf({
        result: makeReconciliationResult({ trade }),
      }).recommendation?.trade,
    ).toEqual(trade);
  });

  it("names the holdings a buy is split across", () => {
    expect(
      summaryOf({
        accounts: [makeInvestmentAccount({ id: "bonds", name: "Bonds" })],
        result: makeReconciliationResult({
          holdingAllocations: [{ accountId: "bonds", allocatedAmount: 300 }],
        }),
      }).recommendation?.holdingSplit,
    ).toEqual([{ accountId: "bonds", accountName: "Bonds", amount: 300 }]);
  });

  it("leaves holdings with nothing to buy out of the split", () => {
    expect(
      summaryOf({
        accounts: [makeInvestmentAccount({ id: "bonds", name: "Bonds" })],
        result: makeReconciliationResult({
          holdingAllocations: [{ accountId: "bonds", allocatedAmount: 0 }],
        }),
      }).recommendation?.holdingSplit,
    ).toEqual([]);
  });

  it("leaves a holding that isn't in the accounts out of the split", () => {
    expect(
      summaryOf({
        result: makeReconciliationResult({
          holdingAllocations: [{ accountId: "gone", allocatedAmount: 60 }],
        }),
      }).recommendation?.holdingSplit,
    ).toEqual([]);
  });
});
