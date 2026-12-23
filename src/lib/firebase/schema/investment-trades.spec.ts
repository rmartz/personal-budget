import { describe, expect, it } from "vitest";

import {
  firebaseToInvestmentTrade,
  investmentTradeToFirebase,
} from "@/lib/firebase/schema/investment-trades";

const stored = {
  amount: 250.5,
  createdAt: "2026-12-20T15:30:00.000Z",
  date: "2026-12-20",
  holdingId: "bonds",
  kind: "sell",
  settlementAccountId: "money-market",
};

describe("firebaseToInvestmentTrade", () => {
  it("reads a stored trade", () => {
    expect(firebaseToInvestmentTrade("trade-1", stored)).toEqual({
      amount: 250.5,
      createdAt: new Date("2026-12-20T15:30:00.000Z"),
      date: "2026-12-20",
      holdingId: "bonds",
      id: "trade-1",
      kind: "sell",
      settlementAccountId: "money-market",
    });
  });

  it("reads a trade with no settlement account as having none", () => {
    const withoutAccount = { ...stored, settlementAccountId: undefined };
    expect(
      "settlementAccountId" in
        firebaseToInvestmentTrade("trade-1", withoutAccount),
    ).toBe(false);
  });

  it("refuses a kind it doesn't know", () => {
    expect(() =>
      firebaseToInvestmentTrade("trade-1", { ...stored, kind: "dividend" }),
    ).toThrow();
  });

  it("refuses an amount that isn't above zero", () => {
    expect(() =>
      firebaseToInvestmentTrade("trade-1", { ...stored, amount: 0 }),
    ).toThrow();
  });

  it("refuses a date that isn't a calendar day", () => {
    expect(() =>
      firebaseToInvestmentTrade("trade-1", { ...stored, date: "2026-12" }),
    ).toThrow();
  });
});

describe("investmentTradeToFirebase", () => {
  it("round-trips through the reader", () => {
    const trade = firebaseToInvestmentTrade("trade-1", stored);
    expect(investmentTradeToFirebase(trade)).toEqual(stored);
  });

  it("leaves out a settlement account that isn't set", () => {
    const written = investmentTradeToFirebase({
      amount: 100,
      createdAt: new Date("2026-12-20T15:30:00.000Z"),
      date: "2026-12-20",
      holdingId: "bonds",
      kind: "buy",
    });
    expect("settlementAccountId" in written).toBe(false);
  });
});
