import { describe, expect, it } from "vitest";

import {
  makeHoldingValue,
  makeInvestmentTrade,
} from "@/lib/investment-trades/fixtures";
import {
  estimateHoldingValue,
  estimateHoldingValues,
  monthEstimateWindow,
} from "@/lib/investment-trades/holding-estimate";

const DECEMBER = monthEstimateWindow("2026-12", "2026-12-20");

describe("monthEstimateWindow", () => {
  it("ends before the next month's first day", () => {
    expect(monthEstimateWindow("2026-12", "2026-12-20")).toEqual({
      before: "2027-01-01",
      through: "2026-12-20",
    });
  });
});

describe("estimateHoldingValue", () => {
  it("is undefined with no value entered", () => {
    expect(
      estimateHoldingValue(
        "acct-stocks",
        [],
        [makeInvestmentTrade()],
        DECEMBER,
      ),
    ).toBeUndefined();
  });

  it("starts from the latest value entered", () => {
    const values = [
      makeHoldingValue({ date: "2026-11-01", value: 9000 }),
      makeHoldingValue({ date: "2026-12-01", value: 10000 }),
    ];
    expect(estimateHoldingValue("acct-stocks", values, [], DECEMBER)).toEqual({
      amount: 10000,
      since: "2026-12-01",
    });
  });

  it("adds the buys and takes away the sales after the value's day", () => {
    const trades = [
      makeInvestmentTrade({ amount: 500, date: "2026-12-10", id: "a" }),
      makeInvestmentTrade({
        amount: 120.25,
        date: "2026-12-15",
        id: "b",
        kind: "sell",
      }),
    ];
    expect(
      estimateHoldingValue(
        "acct-stocks",
        [makeHoldingValue({ date: "2026-12-01", value: 10000 })],
        trades,
        DECEMBER,
      )?.amount,
    ).toBe(10379.75);
  });

  it("takes a trade on the value's day to be in the value already", () => {
    expect(
      estimateHoldingValue(
        "acct-stocks",
        [makeHoldingValue({ date: "2026-12-10", value: 10000 })],
        [makeInvestmentTrade({ date: "2026-12-10" })],
        DECEMBER,
      )?.amount,
    ).toBe(10000);
  });

  it("leaves out a trade dated after today", () => {
    expect(
      estimateHoldingValue(
        "acct-stocks",
        [makeHoldingValue({ date: "2026-12-01", value: 10000 })],
        [makeInvestmentTrade({ date: "2026-12-21" })],
        DECEMBER,
      )?.amount,
    ).toBe(10000);
  });

  it("leaves out a value entered after the month", () => {
    const values = [
      makeHoldingValue({ date: "2026-11-01", value: 9000 }),
      makeHoldingValue({ date: "2026-12-05", value: 10000 }),
    ];
    expect(
      estimateHoldingValue(
        "acct-stocks",
        values,
        [],
        monthEstimateWindow("2026-11", "2026-12-20"),
      )?.since,
    ).toBe("2026-11-01");
  });

  it("counts another holding's trades for neither", () => {
    expect(
      estimateHoldingValue(
        "acct-stocks",
        [makeHoldingValue({ date: "2026-12-01", value: 10000 })],
        [makeInvestmentTrade({ holdingId: "acct-bonds" })],
        DECEMBER,
      )?.amount,
    ).toBe(10000);
  });

  it("never goes below zero", () => {
    expect(
      estimateHoldingValue(
        "acct-stocks",
        [makeHoldingValue({ date: "2026-12-01", value: 100 })],
        [makeInvestmentTrade({ amount: 300, kind: "sell" })],
        DECEMBER,
      )?.amount,
    ).toBe(0);
  });
});

describe("estimateHoldingValues", () => {
  it("leaves out a holding with no value entered", () => {
    expect(
      Object.keys(
        estimateHoldingValues(
          ["acct-stocks", "acct-bonds"],
          [makeHoldingValue()],
          [],
          DECEMBER,
        ),
      ),
    ).toEqual(["acct-stocks"]);
  });
});
