import { describe, expect, it } from "vitest";

import type {
  InvestmentTrade,
  InvestmentTradeKind,
} from "@/lib/firebase/schema/investment-trades";
import {
  netTradedThisMonth,
  recordedNetTraded,
  tradesInMonth,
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
  const entries = { alreadyInvestedThisMonth: 500, holdingBalances: {} };

  it("replaces what was entered with the month's recorded trades", () => {
    const trades = [makeTrade("sell", 120, "2026-12-09")];
    expect(
      withNetTraded(entries, "2026-12", trades).alreadyInvestedThisMonth,
    ).toBe(-120);
  });

  it("adds up what the month's trades sold (#1210)", () => {
    const trades = [
      makeTrade("buy", 300, "2026-12-02"),
      makeTrade("sell", 120.1, "2026-12-09"),
      makeTrade("sell", 30.2, "2026-12-11"),
      makeTrade("sell", 999, "2026-11-30"),
    ];
    expect(withNetTraded(entries, "2026-12", trades).soldThisMonth).toBe(150.3);
  });

  it("passes on the month's trades as their cash moves", () => {
    const createdAt = new Date("2026-12-09T15:00:00.000Z");
    const trades = [
      {
        ...makeTrade("sell", 75, "2026-12-09", createdAt),
        settlementAccountId: "savings",
      },
      makeTrade("buy", 300, "2026-11-30"),
    ];
    expect(
      withNetTraded(entries, "2026-12", trades).recordedTradesThisMonth,
    ).toEqual([
      {
        amount: -75,
        createdAt,
        date: "2026-12-09",
        holdingId: "bonds",
        settlementAccountId: "savings",
      },
    ]);
  });

  it("passes on when each cash balance was entered", () => {
    const cash = { savings: new Date("2026-12-09T14:00:00.000Z") };
    expect(
      withNetTraded(entries, "2026-12", [], {
        cash,
        cashDays: {},
        holdings: {},
      }).cashEnteredAt,
    ).toBe(cash);
  });

  it("passes on when each holding balance was entered", () => {
    const holdings = { bonds: new Date("2026-12-09T14:00:00.000Z") };
    expect(
      withNetTraded(entries, "2026-12", [], {
        cash: {},
        cashDays: {},
        holdings,
      }).holdingEnteredAt,
    ).toBe(holdings);
  });

  it("leaves what was sold to the entered sale with no recorded trade", () => {
    expect(withNetTraded(entries, "2026-12", [])).not.toHaveProperty(
      "soldThisMonth",
    );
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
