import { describe, expect, it } from "vitest";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  countsOnEntryDay,
  type LedgersInMonth,
  oldestEntryDay,
} from "@/lib/reconciliation/ledgers-in-month";

const accounts = ["checking", "savings"].map((id) => ({
  id,
  name: id,
  tier: ReconciliationAccountTier.ShortTerm,
}));

describe("oldestEntryDay", () => {
  it("is the oldest balance's day", () => {
    expect(
      oldestEntryDay({
        accountBalances: { checking: 10, savings: 20 },
        accounts,
        cashEnteredOn: { checking: "2026-12-08", savings: "2026-12-01" },
      }),
    ).toBe("2026-12-01");
  });

  it("ignores an account with no balance and one no longer there", () => {
    expect(
      oldestEntryDay({
        accountBalances: { checking: 10, gone: 5 },
        accounts,
        cashEnteredOn: { checking: "2026-12-08", gone: "2026-12-01" },
      }),
    ).toBe("2026-12-08");
  });

  it("is unknown when one balance's day is", () => {
    expect(
      oldestEntryDay({
        accountBalances: { checking: 10, savings: 20 },
        accounts,
        cashEnteredOn: { checking: "2026-12-08" },
      }),
    ).toBeUndefined();
  });
});

describe("countsOnEntryDay", () => {
  const month: LedgersInMonth = {
    scheduledToInvest: 0,
    billPayments: [],
    enteredEarlier: [
      {
        before: "2026-12-05",
        ledgers: [],
        scheduledCash: {},
        scheduledDeposits: 300,
        scheduledToInvest: 0,
      },
      {
        before: "2026-12-10",
        ledgers: [],
        scheduledCash: {},
        scheduledDeposits: 200,
        scheduledToInvest: 0,
      },
    ],
    earlyBills: { rent: 1500 },
    ledgers: [],
    nearbyBillPayments: [],
    scheduledCash: {},
    scheduledDeposits: 100,
  };

  it.each([
    ["2026-12-04", 300],
    ["2026-12-05", 200],
    ["2026-12-10", 100],
    [undefined, 100],
  ])("for balances entered on %s schedules $%d", (enteredOn, scheduled) => {
    expect(countsOnEntryDay(month, enteredOn).scheduledDeposits).toBe(
      scheduled,
    );
  });

  it("holds the Bills that haven't posted when the day isn't known", () => {
    expect(countsOnEntryDay(month, undefined).earlyBills).toEqual({
      rent: 1500,
    });
    expect(countsOnEntryDay(month, "2026-12-04").earlyBills).toBeUndefined();
  });
});
