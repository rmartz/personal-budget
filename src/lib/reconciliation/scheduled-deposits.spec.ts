import { describe, expect, it } from "vitest";

import {
  affordableBuy,
  scheduledAfterBuys,
  unallocatedAfterDeposits,
} from "@/lib/reconciliation/scheduled-deposits";

describe("affordableBuy", () => {
  it.each([
    ["leaves what is scheduled", 2000, 1500, 500],
    ["stops at no buy", 2000, 2600, 0],
    ["adds nothing to a shortfall", -300, 1500, -300],
  ])("%s", (_name, freeCash, scheduled, expected) => {
    expect(affordableBuy(freeCash, scheduled)).toBe(expected);
  });
});

describe("unallocatedAfterDeposits", () => {
  it("is all the cash outside Ledgers when nothing is scheduled", () => {
    expect(unallocatedAfterDeposits({ outsideLedgers: 2000 })).toEqual({
      unallocatedCash: 2000,
    });
  });

  it("needs nothing more when the cash covers the deposits exactly", () => {
    expect(
      unallocatedAfterDeposits({
        outsideLedgers: 1500,
        scheduledDeposits: 1500,
      }),
    ).toEqual({
      scheduledDeposits: { amount: 1500, stillToCome: 0 },
      unallocatedCash: 0,
    });
  });
});

describe("unallocatedAfterDeposits — Ledger money not invested (#1368)", () => {
  it("takes it off the cash outside Ledgers", () => {
    expect(
      unallocatedAfterDeposits({ notInvested: 800, outsideLedgers: 2000 }),
    ).toEqual({ unallocatedCash: 1200 });
  });

  it("takes it off after the scheduled deposits", () => {
    expect(
      unallocatedAfterDeposits({
        notInvested: 300,
        outsideLedgers: 2000,
        scheduledDeposits: 1500,
      }).unallocatedCash,
    ).toBe(200);
  });

  it("leaves 0, never −0, when it takes all the cash", () => {
    expect(
      unallocatedAfterDeposits({
        notInvested: 0.2,
        outsideLedgers: 120.35 - 120.15,
      }).unallocatedCash,
    ).toBe(0);
  });
});

describe("scheduledAfterBuys", () => {
  const scheduled = {
    alreadyInvestedThisMonth: 0,
    holdingsTotal: 3000,
    ledgerInvested: 3000,
    ledgerTarget: 0,
    scheduledDeposits: 1000,
    scheduledToInvest: 800,
  };

  it("keeps everything while nothing has been bought", () => {
    expect(scheduledAfterBuys(scheduled)).toEqual({
      scheduledDeposits: 1000,
      scheduledToInvest: 800,
    });
  });

  it("takes off no more than what is to invest", () => {
    expect(
      scheduledAfterBuys({
        ...scheduled,
        alreadyInvestedThisMonth: 900,
        holdingsTotal: 3900,
      }),
    ).toEqual({ scheduledDeposits: 200, scheduledToInvest: 0 });
  });

  it("leaves out a buy the Ledgers already called for", () => {
    expect(
      scheduledAfterBuys({
        ...scheduled,
        alreadyInvestedThisMonth: 500,
        holdingsTotal: 3500,
        ledgerTarget: 500,
      }).scheduledDeposits,
    ).toBe(1000);
  });
});
