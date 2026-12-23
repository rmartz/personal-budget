import { describe, expect, it } from "vitest";

import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import {
  cashEnteredWithEdits,
  recordedSettlementsOf,
  type RecordedTradeCash,
  tradesSinceCashEntered,
} from "@/lib/reconciliation/recorded-trade-cash";

const checking: ReconciliationAccount = {
  id: "checking",
  name: "Checking",
  tier: ReconciliationAccountTier.ShortTerm,
};
const savings: ReconciliationAccount = {
  id: "savings",
  name: "Savings",
  tier: ReconciliationAccountTier.Reserve,
};
const accounts = [checking, savings];
const accountBalances = { checking: 1000, savings: 4000 };
const enteredAt = new Date("2026-12-10T12:00:00.000Z");
const cashEnteredAt = { checking: enteredAt, savings: enteredAt };

function sale(overrides: Partial<RecordedTradeCash> = {}): RecordedTradeCash {
  return {
    amount: -250,
    createdAt: new Date("2026-12-10T12:00:01.000Z"),
    date: "2026-12-10",
    ...overrides,
  };
}

function since(
  trades: RecordedTradeCash[],
  entered: Record<string, Date> = cashEnteredAt,
) {
  return tradesSinceCashEntered({
    accountBalances,
    accounts,
    cashEnteredAt: entered,
    trades,
  });
}

describe("tradesSinceCashEntered", () => {
  it("counts a trade recorded after its account's balance was entered", () => {
    expect(since([sale({ settlementAccountId: "checking" })])).toEqual([
      { amount: -250, settlementAccountId: "checking" },
    ]);
  });

  it("leaves out a trade recorded before its account's balance", () => {
    const trade = sale({
      createdAt: new Date("2026-12-10T11:59:59.000Z"),
      settlementAccountId: "checking",
    });
    expect(since([trade])).toEqual([]);
  });

  it("goes by its own account's entry, not another's", () => {
    const trade = sale({ settlementAccountId: "checking" });
    const entered = {
      checking: enteredAt,
      savings: new Date("2026-12-11T09:00:00.000Z"),
    };
    expect(since([trade], entered)).toEqual([
      { amount: -250, settlementAccountId: "checking" },
    ]);
  });

  it("settles a trade naming no account through the trade account", () => {
    // No Long-term account, so Savings, the Reserve anchor.
    expect(since([sale()])).toEqual([
      { amount: -250, settlementAccountId: "savings" },
    ]);
  });

  it("settles a trade naming a removed account through the trade account", () => {
    expect(since([sale({ settlementAccountId: "gone" })])).toEqual([
      { amount: -250, settlementAccountId: "savings" },
    ]);
  });

  it("leaves out a trade dated before the balance was entered", () => {
    const trade = sale({ date: "2026-12-05", settlementAccountId: "checking" });
    expect(since([trade])).toEqual([]);
  });

  it("counts a trade dated a day it still is somewhere at entry", () => {
    // At 06:00 UTC it is still Dec 9 in UTC−12.
    const early = new Date("2026-12-10T06:00:00.000Z");
    const trade = sale({
      createdAt: new Date("2026-12-10T07:00:00.000Z"),
      date: "2026-12-09",
      settlementAccountId: "checking",
    });
    expect(since([trade], { checking: early, savings: early })).toEqual([
      { amount: -250, settlementAccountId: "checking" },
    ]);
  });

  it("counts every trade as in a balance with no entry time", () => {
    expect(since([sale({ settlementAccountId: "checking" })], {})).toEqual([]);
  });
});

describe("recordedSettlementsOf", () => {
  it("sums each account's trades in whole cents, in the accounts' order", () => {
    expect(
      recordedSettlementsOf(accounts, [
        { amount: -0.1, settlementAccountId: "savings" },
        { amount: -0.2, settlementAccountId: "savings" },
        { amount: 40, settlementAccountId: "checking" },
      ]),
    ).toEqual([
      { accountId: "checking", amount: 40 },
      { accountId: "savings", amount: -0.3 },
    ]);
  });

  it("leaves out an account its trades net to nothing in", () => {
    expect(
      recordedSettlementsOf(accounts, [
        { amount: -40, settlementAccountId: "checking" },
        { amount: 40, settlementAccountId: "checking" },
      ]),
    ).toEqual([]);
  });
});

describe("cashEnteredWithEdits", () => {
  it("keeps the entry times when nothing is edited", () => {
    expect(
      cashEnteredWithEdits(cashEnteredAt, { checking: 5 }, { checking: 5 }),
    ).toBe(cashEnteredAt);
  });

  it("counts an unsaved balance as entered after every trade", () => {
    const entered = cashEnteredWithEdits(
      cashEnteredAt,
      { checking: 5 },
      { checking: 7 },
    );
    expect(since([sale({ settlementAccountId: "checking" })], entered)).toEqual(
      [],
    );
  });
});
