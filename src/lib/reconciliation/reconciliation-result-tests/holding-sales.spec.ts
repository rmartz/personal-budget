import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import {
  checking,
  moneyMarket,
  resultOf,
  savings,
} from "@/lib/reconciliation/reconciliation-result-tests/fixtures";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";

/**
 * $5,000 in cash against $5,600 needed, so a Balanced month sells $600 of
 * the $1,400 in holdings: Bonds (40%) at $800 and Stocks (60%) at $600.
 * After the sale their ideals are $320 and $480, so Bonds is $480 over and
 * Stocks $120.
 */
function saleMonth(
  holdings: ReconciliationInputs["holdings"],
): Partial<ReconciliationInputs> {
  return {
    accountBalances: { checking: 1000, mm: 2000, savings: 2000 },
    accounts: [
      { ...checking, targetFloat: 1000 },
      { ...savings, targetFloat: 4600 },
      moneyMarket,
    ],
    expenseAmounts: {},
    expenses: [],
    holdingBalances: { bonds: 800, stocks: 600 },
    holdings,
    ledgers: [
      {
        cashBalance: 0,
        investmentBalance: 1000,
        ledgerId: "ledger",
        monthlyInvestmentTarget: 0,
      },
    ],
    posture: Posture.Balanced,
  };
}

describe("calculateReconciliation — a sale split by holding", () => {
  it("sells from each holding by how far it is over its ideal", () => {
    const result = resultOf(
      saleMonth([
        { id: "bonds", targetPercent: 40 },
        { id: "stocks", targetPercent: 60 },
      ]),
    );
    expect([result.recommendedInvestment, result.holdingSales]).toEqual([
      -600,
      [
        { accountId: "bonds", allocatedAmount: expect.closeTo(480, 9) },
        { accountId: "stocks", allocatedAmount: expect.closeTo(120, 9) },
      ],
    ]);
  });

  it("puts each holding's proceeds into its own settlement account", () => {
    const result = resultOf(
      saleMonth([
        { id: "bonds", settlementAccountId: "savings", targetPercent: 40 },
        { id: "stocks", settlementAccountId: "checking", targetPercent: 60 },
      ]),
    );
    expect(result.tradeSettlements).toEqual([
      { accountId: "checking", amount: -120 },
      { accountId: "savings", amount: -480 },
    ]);
  });

  it("puts the proceeds of a holding with no settlement account into the trade account", () => {
    const result = resultOf(
      saleMonth([
        { id: "bonds", settlementAccountId: "savings", targetPercent: 40 },
        { id: "stocks", targetPercent: 60 },
      ]),
    );
    expect([result.tradeAccountId, result.tradeSettlements]).toEqual([
      "mm",
      [
        { accountId: "savings", amount: -480 },
        { accountId: "mm", amount: -120 },
      ],
    ]);
  });

  it("leaves the sale split out of a buy month", () => {
    const result = resultOf({
      ...saleMonth([
        { id: "bonds", targetPercent: 40 },
        { id: "stocks", targetPercent: 60 },
      ]),
      ledgers: [
        {
          cashBalance: 0,
          investmentBalance: 1000,
          ledgerId: "ledger",
          monthlyInvestmentTarget: 300,
        },
      ],
      accountBalances: { checking: 1000, mm: 9000, savings: 2000 },
    });
    expect([
      result.recommendedInvestment > 0,
      "holdingSales" in result,
    ]).toEqual([true, false]);
  });
});
