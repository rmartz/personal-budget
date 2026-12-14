import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

import type { ReconciliationInputs } from "../reconciliation-types";
import { checking, moneyMarket, resultOf, savings } from "./fixtures";

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

const noLedgers: Partial<ReconciliationInputs> = {
  expenseAmounts: {},
  expenses: [],
  holdingBalances: {},
  holdings: [],
  ledgers: [],
};

function withCash(
  shortTerm: number,
  reserve: number,
  longTerm: number,
): Partial<ReconciliationInputs> {
  return {
    ...noLedgers,
    accountBalances: { checking: shortTerm, mm: longTerm, savings: reserve },
    accounts: [
      { ...checking, targetFloat: 2000 },
      { ...savings, targetFloat: 4010 },
      moneyMarket,
    ],
  };
}

describe("calculateReconciliation — not enough cash", () => {
  it("shows the missing cash as a gap and moves nothing from empty tiers", () => {
    expect(resultOf(withCash(1000, 0, 0))).toMatchObject({
      cashGap: 5010,
      tierTargets: { longTerm: 0, reserve: 4010, shortTerm: 2000 },
      tierTransfers: [],
      unallocatedCash: 0,
    });
  });

  it("moves what long-term holds when that covers only part", () => {
    expect(resultOf(withCash(1000, 0, 3000))).toMatchObject({
      cashGap: 2010,
      tierTransfers: [
        { amount: 1000, from: LongTerm, to: ShortTerm },
        { amount: 2000, from: LongTerm, to: Reserve },
      ],
    });
  });

  it("counts the cash the ledgers hold as needed", () => {
    expect(
      resultOf({
        ...withCash(2000, 4010, 300),
        ledgers: [
          {
            cashBalance: 500,
            investmentBalance: 0,
            ledgerId: "ledger",
            monthlyInvestmentTarget: 0,
          },
        ],
      }),
    ).toMatchObject({
      cashGap: 200,
      tierTargets: { longTerm: 500 },
      tierTransfers: [],
      unallocatedCash: 0,
    });
  });

  it("shows the gap a buy leaves", () => {
    // $200 of spare cash and $300 to buy.
    expect(
      resultOf({
        ...withCash(2000, 4010, 200),
        holdingBalances: { stocks: 0 },
        holdings: [{ id: "stocks", targetPercent: 100 }],
        ledgers: [
          {
            cashBalance: 0,
            investmentBalance: 300,
            ledgerId: "ledger",
            monthlyInvestmentTarget: 300,
          },
        ],
        posture: Posture.Aggressive,
      }),
    ).toMatchObject({ cashGap: 100, recommendedInvestment: 300 });
  });

  it("has no gap when there is enough cash", () => {
    expect(resultOf(withCash(1000, 0, 5010)).cashGap).toBe(0);
  });

  it("sends a reserve surplus to short-term before long-term", () => {
    expect(resultOf(withCash(1000, 6000, 0)).tierTransfers).toEqual([
      { amount: 1000, from: Reserve, to: ShortTerm },
      { amount: 990, from: Reserve, to: LongTerm },
    ]);
  });
});
