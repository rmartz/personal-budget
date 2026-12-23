import { describe, expect, it } from "vitest";

import {
  addedTradeRow,
  isValidTradeAmount,
  prefilledTradeRows,
  rowTotals,
  tradesFromRows,
} from "@/lib/investment-trades/new-trade";

const HOLDINGS = [{ id: "bonds" }, { id: "stocks" }, { id: "intl" }];

describe("isValidTradeAmount", () => {
  it.each([0.01, 0.07, 250, 1234.56])("accepts %s", (amount) => {
    expect(isValidTradeAmount(amount)).toBe(true);
  });

  it.each([0, -5, 1.005, Number.NaN])("refuses %s", (amount) => {
    expect(isValidTradeAmount(amount)).toBe(false);
  });
});

describe("prefilledTradeRows", () => {
  it("starts only the holdings the recommended buy gives a share", () => {
    const rows = prefilledTradeRows(HOLDINGS, {
      holdingSales: [],
      holdingSplit: [
        { accountId: "bonds", amount: 300.004 },
        { accountId: "stocks", amount: 0 },
      ],
      recommendedAmount: 300,
    });
    expect(rows).toEqual([{ amount: 300, holdingId: "bonds", kind: "buy" }]);
  });

  it("starts only the holdings the recommended sale sells", () => {
    const rows = prefilledTradeRows(HOLDINGS, {
      holdingSales: [
        { accountId: "bonds", amount: 480 },
        { accountId: "stocks", amount: 120 },
      ],
      holdingSplit: [{ accountId: "bonds", amount: 999 }],
      recommendedAmount: -600,
    });
    expect(rows).toEqual([
      { amount: 480, holdingId: "bonds", kind: "sell" },
      { amount: 120, holdingId: "stocks", kind: "sell" },
    ]);
  });

  it("starts with no rows when nothing is recommended", () => {
    expect(prefilledTradeRows(HOLDINGS, undefined)).toEqual([]);
  });

  it("leaves out a recommended holding that no longer exists", () => {
    const rows = prefilledTradeRows([{ id: "stocks" }], {
      holdingSales: [],
      holdingSplit: [{ accountId: "gone", amount: 50 }],
      recommendedAmount: 50,
    });
    expect(rows).toEqual([]);
  });
});

describe("addedTradeRow", () => {
  const recommended = [
    { amount: 480, holdingId: "bonds", kind: "sell" as const },
  ];

  it("adds a holding with no recommended trade as a buy with no amount", () => {
    expect(addedTradeRow("intl", recommended)).toEqual({
      holdingId: "intl",
      kind: "buy",
    });
  });

  it("restores a re-added holding's recommended trade", () => {
    expect(addedTradeRow("bonds", recommended)).toEqual({
      amount: 480,
      holdingId: "bonds",
      kind: "sell",
    });
  });
});

describe("rowTotals", () => {
  it("totals the buys and the sales apart, ignoring blank rows", () => {
    expect(
      rowTotals([
        { amount: 100.1, holdingId: "bonds", kind: "buy" },
        { amount: 300.2, holdingId: "stocks", kind: "sell" },
        { amount: 0.2, holdingId: "intl", kind: "sell" },
        { holdingId: "gold", kind: "buy" },
      ]),
    ).toEqual({ bought: 100.1, sold: 300.4 });
  });

  it("is zero both ways with no rows", () => {
    expect(rowTotals([])).toEqual({ bought: 0, sold: 0 });
  });
});

describe("tradesFromRows", () => {
  it("records only the rows with an amount, on the date given", () => {
    const trades = tradesFromRows(
      [
        { amount: 480, holdingId: "bonds", kind: "sell" },
        { holdingId: "stocks", kind: "buy" },
        { amount: 0, holdingId: "intl", kind: "buy" },
      ],
      "2026-12-22",
    );
    expect(trades).toEqual([
      { amount: 480, date: "2026-12-22", holdingId: "bonds", kind: "sell" },
    ]);
  });
});
