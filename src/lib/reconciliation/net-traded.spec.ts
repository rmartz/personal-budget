import { describe, expect, it } from "vitest";

import type {
  InvestmentTrade,
  InvestmentTradeKind,
} from "@/lib/firebase/schema/investment-trades";
import {
  netTradedThisMonth,
  recordedNetTraded,
  tradesInMonth,
  tradesSinceCashEntered,
  withNetTraded,
} from "@/lib/reconciliation/net-traded";

function makeTrade(
  kind: InvestmentTradeKind,
  amount: number,
  date: string,
  createdAt = new Date("2026-12-01T00:00:00.000Z"),
): InvestmentTrade {
  return {
    amount,
    createdAt,
    date,
    holdingId: "bonds",
    id: `${kind}-${date}-${String(amount)}`,
    kind,
  };
}

describe("recordedNetTraded", () => {
  it("adds the month's buys", () => {
    const trades = [
      makeTrade("buy", 100.1, "2026-12-02"),
      makeTrade("buy", 200.2, "2026-12-30"),
    ];
    expect(recordedNetTraded("2026-12", trades)).toBe(300.3);
  });

  it("takes the month's sales away, negative when more was sold", () => {
    const trades = [
      makeTrade("buy", 100, "2026-12-02"),
      makeTrade("sell", 350, "2026-12-15"),
    ];
    expect(recordedNetTraded("2026-12", trades)).toBe(-250);
  });

  it("leaves out trades dated in other months", () => {
    const trades = [
      makeTrade("buy", 100, "2026-11-30"),
      makeTrade("sell", 40, "2026-12-01"),
      makeTrade("buy", 900, "2027-01-01"),
    ];
    expect(recordedNetTraded("2026-12", trades)).toBe(-40);
  });

  it("is undefined for a month with no recorded trade", () => {
    const trades = [makeTrade("buy", 100, "2026-11-30")];
    expect(recordedNetTraded("2026-12", trades)).toBeUndefined();
  });
});

describe("netTradedThisMonth", () => {
  it("counts the recorded trades over what was entered before them", () => {
    const trades = [makeTrade("sell", 75, "2026-12-03")];
    expect(netTradedThisMonth("2026-12", trades, 500)).toBe(-75);
  });

  it("counts what was entered before trades when the month has none", () => {
    expect(netTradedThisMonth("2026-12", [], 500)).toBe(500);
  });

  it("counts nothing when neither was given", () => {
    expect(netTradedThisMonth("2026-12", [], undefined)).toBe(0);
  });
});

describe("withNetTraded", () => {
  it("replaces what was entered with the month's recorded trades", () => {
    const entries = { alreadyInvestedThisMonth: 500, holdingBalances: {} };
    const trades = [makeTrade("sell", 120, "2026-12-09")];
    expect(withNetTraded(entries, "2026-12", trades)).toEqual({
      alreadyInvestedThisMonth: -120,
      holdingBalances: {},
      tradesSinceCashEntered: [],
    });
  });

  it("lists the trades recorded since the cash was entered", () => {
    const entries = { alreadyInvestedThisMonth: 0, holdingBalances: {} };
    const trades = [
      makeTrade("sell", 120, "2026-12-09", new Date("2026-12-09T15:00:00Z")),
    ];
    expect(
      withNetTraded(
        entries,
        "2026-12",
        trades,
        new Date("2026-12-09T14:00:00Z"),
      ).tradesSinceCashEntered,
    ).toEqual([{ amount: -120 }]);
  });
});

describe("tradesSinceCashEntered", () => {
  const cashEnteredAt = new Date("2026-12-10T12:00:00.000Z");

  it("counts a trade recorded after the cash was entered", () => {
    const trades = [
      makeTrade("buy", 300, "2026-12-10", new Date("2026-12-10T12:00:01Z")),
    ];
    expect(tradesSinceCashEntered("2026-12", trades, cashEnteredAt)).toEqual([
      { amount: 300 },
    ]);
  });

  it("leaves out a trade recorded before the cash was entered", () => {
    const trades = [
      makeTrade("buy", 300, "2026-12-10", new Date("2026-12-10T11:59:59Z")),
    ];
    expect(tradesSinceCashEntered("2026-12", trades, cashEnteredAt)).toEqual(
      [],
    );
  });

  it("signs a sale negative and keeps its settlement account", () => {
    const trades = [
      {
        ...makeTrade("sell", 75, "2026-12-11", new Date("2026-12-11T09:00Z")),
        settlementAccountId: "savings",
      },
    ];
    expect(tradesSinceCashEntered("2026-12", trades, cashEnteredAt)).toEqual([
      { amount: -75, settlementAccountId: "savings" },
    ]);
  });

  it("leaves out another month's trade", () => {
    const trades = [
      makeTrade("buy", 300, "2027-01-02", new Date("2027-01-02T09:00Z")),
    ];
    expect(tradesSinceCashEntered("2026-12", trades, cashEnteredAt)).toEqual(
      [],
    );
  });

  it("counts every trade as in the balances without an entry time", () => {
    const trades = [
      makeTrade("buy", 300, "2026-12-10", new Date("2026-12-10T13:00Z")),
    ];
    expect(tradesSinceCashEntered("2026-12", trades, undefined)).toEqual([]);
  });
});

describe("tradesInMonth", () => {
  it("lists the month's trades, latest first", () => {
    const trades = [
      makeTrade("buy", 100, "2026-12-02"),
      makeTrade("sell", 50, "2026-11-30"),
      makeTrade("buy", 300, "2026-12-20"),
    ];
    expect(
      tradesInMonth("2026-12", trades).map(({ amount }) => amount),
    ).toEqual([300, 100]);
  });
});
