import { describe, expect, it } from "vitest";

import type { PlacedNearbyPayment } from "@/lib/reconciliation/counted-bills";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import {
  coveredExpenses,
  holdNearbyBills,
  leaveInLedgers,
  nearbyBillsResult,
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
    ).toMatchObject({ fromLedgers: 0, missing: 0, paidFromLedgers: 1000 });
  });

  it("gives a paid one its Ledger's cash before one due earlier", () => {
    const { claims, missing } = claimsOf([
      makeNearby("rent", 1000),
      makeNearby("water", 500, { date: "2027-02-02", isPaid: true }),
    ]);
    expect(claims.map((c) => [c.payment.id, c.fromLedger, c.missing])).toEqual([
      ["water", 50000, 0],
      ["rent", 50000, 50000],
    ]);
    expect(missing).toBe(500);
  });

  it("still holds one paid since its balance was entered, first (#1384)", () => {
    const nearby = claimsOf([
      makeNearby("rent", 1000),
      makeNearby("water", 500, {
        date: "2027-02-02",
        isPaid: true,
        outdatedAccountId: "checking",
      }),
    ]);
    expect(nearby).toMatchObject({
      fromLedgers: 1000,
      missing: 500,
      paidFromLedgers: 0,
    });
    expect(holdNearbyBills(nearby, 100)).toMatchObject([
      { amount: 500, id: "water" },
      { amount: 600, id: "rent" },
    ]);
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

describe("leaveInLedgers", () => {
  it("leaves the latest payments' cash, but never a paid one's", () => {
    const { claims, fromLedgers, missing } = leaveInLedgers(
      claimsOf([
        makeNearby("rent", 600),
        makeNearby("tax", 100, { isPaid: true }),
        makeNearby("water", 300),
      ]),
      400,
    );
    expect(claims.map((c) => [c.payment.id, c.fromLedger])).toEqual([
      ["tax", 10000],
      ["rent", 50000],
      ["water", 0],
    ]);
    expect([fromLedgers, missing]).toEqual([500, 400]);
  });
});

describe("leaveInLedgers — one paid but still held (#1384)", () => {
  it("leaves its Ledger's cash only after every other payment's", () => {
    const { claims } = leaveInLedgers(
      claimsOf([
        makeNearby("rent", 600),
        makeNearby("water", 300, {
          isPaid: true,
          outdatedAccountId: "checking",
        }),
      ]),
      700,
    );
    expect(claims.map((c) => [c.payment.id, c.fromLedger])).toEqual([
      ["water", 20000],
      ["rent", 0],
    ]);
  });
});

describe("holdNearbyBills", () => {
  const nearby = claimsOf([
    makeNearby("rent", 1200),
    makeNearby("tax", 50, { isPaid: true }),
    makeNearby("water", 300),
  ]);

  it("shares the cash left by date, down to nothing", () => {
    expect(holdNearbyBills(nearby, 350)).toMatchObject([
      { amount: 1200, id: "rent" },
      { amount: 100, id: "water" },
    ]);
  });

  it("holds only the Ledgers' part when cash is short", () => {
    expect(holdNearbyBills(nearby, -100)).toMatchObject([
      { amount: 950, id: "rent" },
      { amount: 0, id: "water" },
    ]);
  });
});

describe("nearbyBillsResult", () => {
  const resultWith = (
    investmentBalance: number,
    holdingsWorth: number,
    overrides: Partial<NearbyClaimsInput> = {},
  ) => {
    const nearby = claimsOf([makeNearby("rent", 1800)], overrides);
    return nearbyBillsResult({
      held: holdNearbyBills(nearby, 0),
      holdingsWorth,
      ledgers: [{ investmentBalance, ledgerId: "home" }],
      nearby,
    });
  };

  it.each([
    ["its Ledger has it invested", 5000, 5000, 800, 0],
    ["its Ledger has some invested", 300, 5000, 300, 500],
    ["the holdings are worth less", 5000, 200, 200, 600],
  ])("splits the rest when %s", (_, balance, worth, invested, notCovered) => {
    expect(resultWith(balance, worth)).toEqual({
      held: [{ amount: 1000, id: "rent", invested }],
      invested,
      notCovered,
    });
  });

  it("names nothing invested when its Ledger has none", () => {
    expect(resultWith(0, 5000)).toEqual({
      held: [{ amount: 1000, id: "rent" }],
      notCovered: 800,
    });
  });

  it("leaves what a scheduled deposit is to bring not covered", () => {
    expect(
      resultWith(5000, 5000, {
        scheduledCash: { home: 600 },
        scheduledCashTotal: 600,
      }),
    ).toMatchObject({ invested: 200, notCovered: 600 });
  });
});

describe("nearbyClaims — what a Ledger covered on the due day (#1360)", () => {
  const rent = makeNearby("rent", 1000, { due: "before" });
  const water = makeNearby("water", 600, { due: "before" });

  it("is held in full, apart from the Ledger's cash", () => {
    const nearby = claimsOf([rent], { earlyBills: { rent: 700 }, ledgers: [] });
    expect(coveredExpenses(nearby)).toMatchObject([
      { amount: 700, early: true, payingAccountId: "checking" },
    ]);
    expect(nearby).toMatchObject({ fromLedgers: 0, missing: 300 });
  });

  it("is held for one paid since its balance was entered (#1384)", () => {
    const nearby = claimsOf(
      [{ ...rent, isPaid: true, outdatedAccountId: "checking" }],
      { earlyBills: { rent: 700 }, ledgers: [] },
    );
    expect(coveredExpenses(nearby)).toMatchObject([{ amount: 700 }]);
  });

  it("stays with it when a later one was paid early", () => {
    const nearby = claimsOf([rent, { ...water, isPaid: true }], {
      earlyBills: { rent: 1000, water: 200 },
      ledgers: [],
    });
    expect(coveredExpenses(nearby)).toMatchObject([
      { amount: 1000, id: "rent" },
    ]);
    expect(nearby).toMatchObject({ missing: 0, paidFromLedgers: 0 });
  });

  it("is in what the closed month says was held", () => {
    const nearby = claimsOf([rent], { earlyBills: { rent: 700 }, ledgers: [] });
    expect(
      nearbyBillsResult({
        held: holdNearbyBills(nearby, 100),
        holdingsWorth: 0,
        ledgers: [],
        nearby,
      }),
    ).toEqual({ held: [{ amount: 800, id: "rent" }], notCovered: 200 });
  });
});
