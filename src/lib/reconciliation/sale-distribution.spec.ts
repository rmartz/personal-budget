import { describe, expect, it } from "vitest";

import { distributeInvestmentSale } from "@/lib/reconciliation/sale-distribution";

// Bonds 30% at $4,000, US Stocks 50% at $5,000, Intl 20% at $1,000: the
// worked example on #1193.
const holdings = [
  { accountId: "bonds", currentBalance: 4000, targetPercent: 30 },
  { accountId: "stocks", currentBalance: 5000, targetPercent: 50 },
  { accountId: "intl", currentBalance: 1000, targetPercent: 20 },
];

const soldOf = (
  result: ReturnType<typeof distributeInvestmentSale>,
  id: string,
) => result.find((r) => r.accountId === id)?.allocatedAmount;

describe("distributeInvestmentSale — empty and zero inputs", () => {
  it("returns an empty array when no holdings are provided", () => {
    expect(distributeInvestmentSale([], 1000)).toEqual([]);
  });

  it("sells nothing of any holding when the sale is zero", () => {
    expect(
      distributeInvestmentSale(holdings, 0).map((r) => r.allocatedAmount),
    ).toEqual([0, 0, 0]);
  });

  it("sells nothing from holdings that hold nothing", () => {
    expect(
      distributeInvestmentSale(
        [
          { accountId: "a", currentBalance: 0, targetPercent: 60 },
          { accountId: "b", currentBalance: 0, targetPercent: 40 },
        ],
        500,
      ).map((r) => r.allocatedAmount),
    ).toEqual([0, 0]);
  });
});

describe("distributeInvestmentSale — selling the excess", () => {
  it("sells from the holdings above their ideal, in proportion to how far above", () => {
    // After the $500 sale: ideals $2,850 / $4,750 / $1,900, so excesses of
    // $1,150 and $250 out of $1,400.
    const result = distributeInvestmentSale(holdings, 500);
    expect([
      soldOf(result, "bonds"),
      soldOf(result, "stocks"),
      soldOf(result, "intl"),
    ]).toEqual([
      expect.closeTo((500 * 1150) / 1400, 9),
      expect.closeTo((500 * 250) / 1400, 9),
      0,
    ]);
  });

  it("measures the ideals against the total after the sale", () => {
    // After the $2,000 sale: ideals $2,400 / $4,000 / $1,600, so excesses
    // of $1,600 and $1,000 out of $2,600, though only $1,000 is over target
    // before it.
    const result = distributeInvestmentSale(holdings, 2000);
    expect([soldOf(result, "bonds"), soldOf(result, "stocks")]).toEqual([
      expect.closeTo((2000 * 1600) / 2600, 9),
      expect.closeTo((2000 * 1000) / 2600, 9),
    ]);
  });

  it("sells the whole sale", () => {
    const result = distributeInvestmentSale(holdings, 2000);
    expect(result.reduce((sum, r) => sum + r.allocatedAmount, 0)).toBeCloseTo(
      2000,
      9,
    );
  });

  it("sells all of a single holding's sale from it", () => {
    expect(
      distributeInvestmentSale(
        [{ accountId: "a", currentBalance: 800, targetPercent: 100 }],
        300,
      ),
    ).toEqual([{ accountId: "a", allocatedAmount: 300 }]);
  });

  it("weighs targets as shares of all the targets", () => {
    // Targets totalling 200% count as 50% each: after the $200 sale the
    // ideals are $400 each, so only A's $200 is over.
    const result = distributeInvestmentSale(
      [
        { accountId: "a", currentBalance: 600, targetPercent: 100 },
        { accountId: "b", currentBalance: 400, targetPercent: 100 },
      ],
      200,
    );
    expect(result.map((r) => r.allocatedAmount)).toEqual([200, 0]);
  });
});

describe("distributeInvestmentSale — beyond the excess", () => {
  it("sells the rest in proportion to what each holding still holds", () => {
    // Targets totalling 100.005% are left as set, so the excess falls just
    // short of the sale; the shortfall comes from both holdings by value.
    const result = distributeInvestmentSale(
      [
        { accountId: "a", currentBalance: 500, targetPercent: 50.005 },
        { accountId: "b", currentBalance: 500, targetPercent: 50 },
      ],
      100,
    );
    expect(result.reduce((sum, r) => sum + r.allocatedAmount, 0)).toBeCloseTo(
      100,
      9,
    );
  });
});

describe("distributeInvestmentSale — capped at each holding's value", () => {
  it("sells all of a holding with no target, and no more", () => {
    // A 0% target leaves all $1,000 of Intl in excess, a fifth of the
    // $5,000 excess: it sells all $1,000 of it.
    const result = distributeInvestmentSale(
      [
        { accountId: "stocks", currentBalance: 9000, targetPercent: 100 },
        { accountId: "intl", currentBalance: 1000, targetPercent: 0 },
      ],
      5000,
    );
    expect(soldOf(result, "intl")).toBeCloseTo(1000, 9);
  });

  it("sells all of every holding for a sale of everything they hold", () => {
    expect(
      distributeInvestmentSale(holdings, 12_000).map((r) => r.allocatedAmount),
    ).toEqual([4000, 5000, 1000]);
  });
});
