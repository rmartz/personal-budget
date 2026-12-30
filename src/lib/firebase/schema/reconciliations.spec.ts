import { describe, expect, it, vi } from "vitest";

import { closedMonthToFirebase } from "@/lib/firebase/schema/closed-months";
import { firebaseToReconciliation } from "@/lib/firebase/schema/reconciliations";
import { makeClosedMonth } from "@/lib/reconciliation/fixtures";

const { reportUnreadableRecord } = vi.hoisted(() => ({
  reportUnreadableRecord: vi.fn(),
}));

vi.mock("@/lib/firebase/unreadable-records", () => ({
  reportUnreadableRecord,
}));

const stored = {
  accountBalances: { "account-a": 1500 },
  alreadyInvestedThisMonth: 130,
  cardBalances: { "card-a": { totalBalance: 730 } },
  holdingBalances: { "holding-a": 6650 },
  updatedAt: "2026-11-30T18:00:00.000Z",
};

describe("firebaseToReconciliation", () => {
  it("reads the stored inputs", () => {
    expect(firebaseToReconciliation("2026-11", stored)).toEqual({
      accountBalances: { "account-a": 1500 },
      alreadyInvestedThisMonth: 130,
      cardBalances: { "card-a": { totalBalance: 730 } },
      holdingBalances: { "holding-a": 6650 },
      month: "2026-11",
      updatedAt: new Date("2026-11-30T18:00:00.000Z"),
    });
  });

  it("reads when each cash balance was last written (#1210)", () => {
    expect(
      firebaseToReconciliation("2026-11", {
        ...stored,
        accountBalancesUpdatedAt: { "account-a": "2026-11-29T09:30:00.000Z" },
      }).accountBalancesUpdatedAt,
    ).toEqual({ "account-a": new Date("2026-11-29T09:30:00.000Z") });
  });

  it("reads when each holding balance was last written (#1210)", () => {
    expect(
      firebaseToReconciliation("2026-11", {
        ...stored,
        holdingBalancesUpdatedAt: { "holding-a": "2026-11-29T10:15:00.000Z" },
      }).holdingBalancesUpdatedAt,
    ).toEqual({ "holding-a": new Date("2026-11-29T10:15:00.000Z") });
  });

  it("sets the month from the record's key", () => {
    expect(firebaseToReconciliation("2025-04", stored).month).toBe("2025-04");
  });

  it("reads a month with one input entered", () => {
    expect(
      firebaseToReconciliation("2026-11", {
        accountBalances: { "account-a": 1500 },
        updatedAt: "2026-11-30T18:00:00.000Z",
      }),
    ).toEqual({
      accountBalances: { "account-a": 1500 },
      cardBalances: {},
      holdingBalances: {},
      month: "2026-11",
      updatedAt: new Date("2026-11-30T18:00:00.000Z"),
    });
  });

  it("drops the monthly Bill amounts a month stored before #1291", () => {
    expect(
      firebaseToReconciliation("2026-11", {
        ...stored,
        expenseAmounts: { "expense-a": 240 },
      }),
    ).toEqual(firebaseToReconciliation("2026-11", stored));
  });

  it("drops what an explicitly saved month also stored", () => {
    const parsed = firebaseToReconciliation("2026-11", {
      ...stored,
      result: { recommendedInvestment: 320 },
      savedAt: "2026-11-30T18:00:00.000Z",
    });
    expect(Object.keys(parsed)).not.toContain("result");
  });

  it("refuses a balance that isn't a number", () => {
    expect(() =>
      firebaseToReconciliation("2026-11", {
        accountBalances: { "account-a": "1500" },
      }),
    ).toThrow();
  });
});

describe("firebaseToReconciliation — Bills marked paid (#1352)", () => {
  it("reads the marks by transaction id", () => {
    expect(
      firebaseToReconciliation("2026-11", {
        paidBillPayments: {
          "phone_2026-11-01": { accountId: "a1", enteredOn: "2026-11-06" },
          "rent_2026-11-01": true,
          "water_2026-11-01": { accountId: "a1", paidOn: "2026-11-06" },
        },
      }).paidBillPayments,
    ).toEqual({
      "phone_2026-11-01": { accountId: "a1", enteredOn: "2026-11-06" },
      "rent_2026-11-01": true,
      "water_2026-11-01": { accountId: "a1", paidOn: "2026-11-06" },
    });
  });

  it("keeps the month when a mark can't be read", () => {
    expect(
      firebaseToReconciliation("2026-11", {
        paidBillPayments: { "phone_2026-11-01": "yes" },
      }).paidBillPayments,
    ).toEqual({ "phone_2026-11-01": undefined });
  });

  it("keeps the month when an entry day can't be read", () => {
    expect(
      firebaseToReconciliation("2026-11", {
        accountBalances: { a1: 5 },
        accountBalancesEnteredOn: { a1: "soon", a2: "2026-11-09" },
      }).accountBalancesEnteredOn,
    ).toEqual({ a1: undefined, a2: "2026-11-09" });
  });

  it("reads a month from before them as having none", () => {
    expect(
      firebaseToReconciliation("2026-11", stored).paidBillPayments,
    ).toBeUndefined();
  });
});

describe("firebaseToReconciliation with a closed snapshot", () => {
  it("reads the month as it closed", () => {
    const closed = makeClosedMonth();
    expect(
      firebaseToReconciliation("2026-11", {
        ...stored,
        closed: JSON.parse(JSON.stringify(closedMonthToFirebase(closed))),
      }).closed,
    ).toEqual(closed);
  });

  describe("that can't be read", () => {
    function readUnreadable() {
      return firebaseToReconciliation("2026-11", {
        ...stored,
        closed: { closedAt: "2026-12-01T12:00:00.000Z" },
      });
    }

    it("still reads the month as closed", () => {
      expect(readUnreadable().closedUnreadable).toBe(true);
    });

    it("keeps the month's inputs", () => {
      expect(readUnreadable().holdingBalances).toEqual({ "holding-a": 6650 });
    });

    it("reports the snapshot by its path", () => {
      readUnreadable();
      expect(reportUnreadableRecord).toHaveBeenCalledWith(
        "reconciliations/2026-11/closed",
        expect.any(Error),
      );
    });
  });
});
