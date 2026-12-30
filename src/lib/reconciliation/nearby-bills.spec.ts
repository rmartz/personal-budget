import { describe, expect, it } from "vitest";

import type { PlacedNearbyPayment } from "@/lib/reconciliation/counted-bills";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import {
  holdNearbyBills,
  nearbyClaims,
  type NearbyClaimsInput,
} from "@/lib/reconciliation/nearby-bills";

function makeNearby(
  id: string,
  amount: number,
  overrides: Partial<PlacedNearbyPayment> = {},
): PlacedNearbyPayment {
  return {
    ...makeBillPayment({ amount, billId: id, date: "2027-02-01", id }),
    accountId: "checking",
    due: "after",
    isPaid: false,
    isPaidByEntryDay: false,
    ...overrides,
  };
}

const claimsOf = (
  nearby: PlacedNearbyPayment[],
  overrides: Partial<NearbyClaimsInput> = {},
) =>
  nearbyClaims({
    ledgers: [
      { cashBalance: 1000, ledgerId: "home" },
      { cashBalance: 300, ledgerId: "car" },
    ],
    nearby,
    scheduledCashTotal: 0,
    ...overrides,
  });

describe("nearbyClaims", () => {
  it("gives an earlier payment its Ledger's cash first", () => {
    const { claims, fromLedgers, missing } = claimsOf([
      makeNearby("rent", 800.1),
      makeNearby("water", 300),
    ]);
    // In whole cents.
    expect(claims.map((c) => [c.fromLedger, c.missing])).toEqual([
      [80010, 0],
      [19990, 10010],
    ]);
    expect([fromLedgers, missing]).toEqual([1000, 100.1]);
  });

  it("takes nothing from an overspent Ledger", () => {
    expect(
      claimsOf([makeNearby("rent", 800)], {
        ledgers: [{ cashBalance: -200, ledgerId: "home" }],
      }),
    ).toMatchObject({ fromLedgers: 0, missing: 800 });
  });

  it("takes a paid one off its Ledger and needs nothing more for it", () => {
    expect(
      claimsOf([makeNearby("rent", 1500, { isPaid: true })]),
    ).toMatchObject({ fromLedgers: 1000, missing: 0 });
  });

  it("counts a scheduled deposit only for its own Ledger's Bills", () => {
    const nearby = [
      makeNearby("rent", 1400),
      makeNearby("tires", 700, { ledgerId: "car" }),
    ];
    expect(
      claimsOf(nearby, {
        scheduledCash: { car: 900 },
        scheduledCashTotal: 900,
      }),
    ).toMatchObject({ fromScheduled: 400, missing: 800 });
  });

  it("counts no more than is still scheduled in all", () => {
    expect(
      claimsOf([makeNearby("rent", 1800)], {
        scheduledCash: { home: 500 },
        scheduledCashTotal: 200,
      }).fromScheduled,
    ).toBe(200);
  });
});

describe("holdNearbyBills", () => {
  const claims = claimsOf([
    makeNearby("rent", 1200),
    makeNearby("tax", 50, { isPaid: true }),
    makeNearby("water", 300),
  ]);

  it("shares the cash left by date, down to nothing", () => {
    expect(holdNearbyBills(claims, 350)).toMatchObject({
      held: [
        { amount: 1200, id: "rent" },
        { amount: 150, id: "water" },
      ],
      stillToCome: 150,
    });
  });

  it("holds only the Ledgers' part when cash is short", () => {
    expect(holdNearbyBills(claims, -100)).toMatchObject({
      held: [
        { amount: 1000, id: "rent" },
        { amount: 0, id: "water" },
      ],
      stillToCome: 500,
    });
  });
});
