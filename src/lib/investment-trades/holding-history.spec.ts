import { describe, expect, it } from "vitest";

import {
  makeHoldingValue,
  makeInvestmentTrade,
} from "@/lib/investment-trades/fixtures";
import { holdingHistory } from "@/lib/investment-trades/holding-history";

describe("holdingHistory", () => {
  it("lists the newest line first", () => {
    const rows = holdingHistory(
      "acct-stocks",
      [makeHoldingValue({ date: "2026-12-01" })],
      [makeInvestmentTrade({ date: "2026-12-10" })],
    );
    expect(rows.map(({ event }) => event.kind)).toEqual(["trade", "value"]);
  });

  it("works out the value after each trade", () => {
    const rows = holdingHistory(
      "acct-stocks",
      [makeHoldingValue({ date: "2026-12-01", value: 10000 })],
      [
        makeInvestmentTrade({ amount: 500, date: "2026-12-10", id: "a" }),
        makeInvestmentTrade({
          amount: 200,
          date: "2026-12-15",
          id: "b",
          kind: "sell",
        }),
      ],
    );
    expect(rows.map(({ value }) => value)).toEqual([10300, 10500, 10000]);
  });

  it("has no value for a trade before the first value entered", () => {
    const rows = holdingHistory(
      "acct-stocks",
      [makeHoldingValue({ date: "2026-12-01" })],
      [makeInvestmentTrade({ date: "2026-11-20" })],
    );
    expect(rows.at(-1)?.value).toBeUndefined();
  });

  it("sets the value to one entered later, whatever the trades before", () => {
    const rows = holdingHistory(
      "acct-stocks",
      [
        makeHoldingValue({ date: "2026-12-01", id: "a", value: 10000 }),
        makeHoldingValue({ date: "2026-12-20", id: "b", value: 9800 }),
      ],
      [makeInvestmentTrade({ amount: 500, date: "2026-12-10" })],
    );
    expect(rows[0]?.value).toBe(9800);
  });

  it("puts a trade before the value entered the same day", () => {
    const rows = holdingHistory(
      "acct-stocks",
      [makeHoldingValue({ date: "2026-12-10", value: 10000 })],
      [makeInvestmentTrade({ date: "2026-12-10" })],
    );
    expect(rows.map(({ event }) => event.kind)).toEqual(["value", "trade"]);
  });

  it("leaves out another holding's lines", () => {
    expect(
      holdingHistory(
        "acct-stocks",
        [makeHoldingValue({ holdingId: "acct-bonds" })],
        [makeInvestmentTrade({ holdingId: "acct-bonds" })],
      ),
    ).toEqual([]);
  });
});
