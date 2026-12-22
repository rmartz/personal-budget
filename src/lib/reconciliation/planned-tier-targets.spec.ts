import { describe, expect, it } from "vitest";

import { plannedTierTargets } from "@/lib/reconciliation/planned-tier-targets";
import { resultOf } from "@/lib/reconciliation/reconciliation-result-tests/fixtures";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import type { TierTargets } from "@/lib/reconciliation/tier-transfers";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

const targets: TierTargets = { longTerm: 400, reserve: 2000, shortTerm: 2600 };

function sumCents({ longTerm, reserve, shortTerm }: TierTargets): number {
  return (
    dollarsToWholeCents(longTerm) +
    dollarsToWholeCents(reserve) +
    dollarsToWholeCents(shortTerm)
  );
}

// What the accounts hold after the trade, in whole cents.
function cashAfterTrade(result: ReconciliationResult): number {
  const { longTerm, reserve, shortTerm } = result.cashBalances;
  return (
    sumCents({ longTerm, reserve, shortTerm }) -
    dollarsToWholeCents(result.recommendedInvestment)
  );
}

// $1,000 of cash, no holdings to sell, and $400 of ledger cash, against
// Everyday and Savings targets of $2,600 and $2,000: a $4,000 gap.
const gapInputs = {
  accountBalances: { checking: 500, mm: 0, savings: 500 },
  holdingBalances: {},
  holdings: [],
  ledgers: [
    {
      cashBalance: 400,
      investmentBalance: 0,
      ledgerId: "ledger",
      monthlyInvestmentTarget: 0,
    },
  ],
};

describe("plannedTierTargets", () => {
  it("keeps the targets when there is no gap", () => {
    expect(plannedTierTargets({ cashGap: 0, tierTargets: targets })).toEqual(
      targets,
    );
  });

  it("takes a small gap from Long-term alone", () => {
    expect(plannedTierTargets({ cashGap: 150, tierTargets: targets })).toEqual({
      longTerm: 250,
      reserve: 2000,
      shortTerm: 2600,
    });
  });

  it("takes the rest from Savings once Long-term reaches $0", () => {
    expect(plannedTierTargets({ cashGap: 900, tierTargets: targets })).toEqual({
      longTerm: 0,
      reserve: 1500,
      shortTerm: 2600,
    });
  });

  it("takes from Everyday last", () => {
    expect(plannedTierTargets({ cashGap: 3000, tierTargets: targets })).toEqual(
      { longTerm: 0, reserve: 0, shortTerm: 2000 },
    );
  });

  it("works in whole cents", () => {
    expect(
      plannedTierTargets({
        cashGap: 0.3,
        tierTargets: { longTerm: 0.1, reserve: 0.2, shortTerm: 5 },
      }),
    ).toEqual({ longTerm: 0, reserve: 0, shortTerm: 5 });
  });

  it("has a gap in the gap fixture, with no trade to cover it", () => {
    const { cashGap, recommendedInvestment } = resultOf(gapInputs);
    expect({ cashGap, recommendedInvestment }).toEqual({
      cashGap: 4000,
      recommendedInvestment: 0,
    });
  });

  it("adds up to the cash in the accounts after the trade in a gap month", () => {
    const result = resultOf(gapInputs);
    expect(sumCents(plannedTierTargets(result))).toBe(cashAfterTrade(result));
  });

  it("adds up to the cash in the accounts after the trade when cash is left over", () => {
    const result = resultOf();
    expect(sumCents(plannedTierTargets(result))).toBe(cashAfterTrade(result));
  });

  it("stops at $0 when the accounts are overdrawn, so it can't add up to the cash", () => {
    // −$500 of cash: every target is $0, not below it.
    const result = resultOf({
      ...gapInputs,
      accountBalances: { checking: -500, mm: 0, savings: 0 },
    });
    expect(plannedTierTargets(result)).toEqual({
      longTerm: 0,
      reserve: 0,
      shortTerm: 0,
    });
  });
});
