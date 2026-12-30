import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

const { reportUnreadableRecord } = vi.hoisted(() => ({
  reportUnreadableRecord: vi.fn(),
}));

vi.mock("@/lib/firebase/unreadable-records", () => ({
  reportUnreadableRecord,
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import {
  makeReconciliation,
  toStoredReconciliation,
} from "@/lib/reconciliation/fixtures";
import { patchReconciliation } from "@/server/data/reconciliations";

const get = vi.fn();
const update = vi.fn();
const transaction = vi.fn();
const child = vi.fn();
const ref = vi.fn();

beforeEach(() => {
  // No month stored yet, unless a test says otherwise.
  get.mockResolvedValue({ exists: () => false });
  child.mockReturnValue({ transaction });
  ref.mockReturnValue({ child, get, update });
  vi.mocked(getAdminDatabase).mockReturnValue({ ref } as never);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("patchReconciliation", () => {
  const updatedAt = new Date("2026-11-30T18:00:00.000Z");

  it("writes to the caller's record for the month", async () => {
    await patchReconciliation("uid-1", "2026-11", {}, updatedAt);
    expect(ref).toHaveBeenCalledWith("users/uid-1");
  });

  it("writes only the named inputs, with the update time", async () => {
    await patchReconciliation(
      "uid-1",
      "2026-11",
      { accountBalances: { a1: 1500 }, holdingBalances: { h1: null } },
      updatedAt,
    );
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        "reconciliations/2026-11/accountBalances/a1": 1500,
        "reconciliations/2026-11/holdingBalances/h1": null,
        "reconciliations/2026-11/updatedAt": "2026-11-30T18:00:00.000Z",
      }),
    );
  });

  it("writes only the Paid mark, leaving the balances alone (#1352)", async () => {
    await patchReconciliation(
      "uid-1",
      "2026-11",
      { paidBillPayments: { "rent_2026-11-01": true } },
      updatedAt,
    );
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "reconciliations/2026-11/paidBillPayments/rent_2026-11-01": true,
      "reconciliations/2026-11/updatedAt": "2026-11-30T18:00:00.000Z",
    });
  });

  it("bounds the day of a not paid mark sent by a clock ahead (#1352)", async () => {
    await patchReconciliation(
      "uid-1",
      "2026-11",
      {
        paidBillPayments: {
          "rent_2026-11-01": { accountId: "a1", enteredOn: "2026-12-25" },
        },
      },
      updatedAt,
    );
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        "reconciliations/2026-11/paidBillPayments/rent_2026-11-01": {
          accountId: "a1",
          enteredOn: "2026-12-01",
        },
      }),
    );
  });

  const daySent = async (
    accountBalance: number | null,
    valuesDate?: string,
  ): Promise<unknown> => {
    await patchReconciliation(
      "uid-1",
      "2026-11",
      { accountBalances: { a1: accountBalance }, valuesDate },
      new Date("2026-11-30T03:00:00.000Z"),
    );
    const [paths] = update.mock.calls[0] as [Record<string, unknown>];
    return paths["reconciliations/2026-11/accountBalancesEnteredOn/a1"];
  };

  it.each([
    ["the user's own day", 5, "2026-11-30", "2026-11-30"],
    ["the earliest day when none is sent", 5, undefined, "2026-11-29"],
    ["the latest real day for a clock ahead", 5, "2026-12-25", "2026-11-30"],
    ["the day typed for a late retry", 5, "2026-11-20", "2026-11-20"],
    ["no day for a cleared balance", null, "2026-11-30", null],
  ])(
    "stores %s with a cash balance (#1352)",
    async (_name, amount, sent, day) => {
      expect(await daySent(amount, sent)).toBe(day);
    },
  );

  it("stamps when each cash balance was written (#1210)", async () => {
    await patchReconciliation(
      "uid-1",
      "2026-11",
      { accountBalances: { a1: null } },
      updatedAt,
    );
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        "reconciliations/2026-11/accountBalancesUpdatedAt/a1":
          "2026-11-30T18:00:00.000Z",
      }),
    );
  });

  // Alley was entered before entry times were stored; the month was last
  // written on Dec 10.
  function storeUntimedAlley() {
    get.mockResolvedValue({
      exists: () => true,
      val: () =>
        toStoredReconciliation(
          makeReconciliation({
            accountBalances: { alley: 8000 },
            month: "2026-12",
            updatedAt: new Date("2026-12-10T09:00:00.000Z"),
          }),
        ),
    });
  }

  // The update a legacy time's transaction would make to what is stored.
  async function legacyTimeOver(current: unknown): Promise<unknown> {
    storeUntimedAlley();
    await patchReconciliation(
      "uid-1",
      "2026-12",
      { cardBalances: { rewards: { totalBalance: 50 } } },
      new Date("2026-12-24T10:05:00.000Z"),
    );
    const updater = transaction.mock.calls[0]?.[0] as (
      value: unknown,
    ) => unknown;
    return updater(current);
  }

  it("keeps an untimed balance's time before another field is written (#1210)", async () => {
    storeUntimedAlley();
    await patchReconciliation(
      "uid-1",
      "2026-12",
      { cardBalances: { rewards: { totalBalance: 50 } } },
      new Date("2026-12-24T10:05:00.000Z"),
    );
    expect(child).toHaveBeenCalledWith("accountBalancesUpdatedAt/alley");
  });

  it("fixes an untimed balance at the month's last write (#1210)", async () => {
    expect(await legacyTimeOver(null)).toBe("2026-12-10T09:00:00.000Z");
  });

  it("keeps an untimed balance's time before the month is written (#1210)", async () => {
    const order: string[] = [];
    transaction.mockImplementation(async () => {
      await Promise.resolve();
      order.push("legacy time");
    });
    update.mockImplementation(() => {
      order.push("month");
    });
    await legacyTimeOver(null);
    expect(order.lastIndexOf("legacy time")).toBeLessThan(
      order.indexOf("month"),
    );
  });

  it("leaves a time a racing save wrote first (#1210)", async () => {
    expect(await legacyTimeOver("2026-12-24T10:05:01.000Z")).toBe(
      "2026-12-24T10:05:01.000Z",
    );
  });

  it("gives a balance it writes the new time (#1210)", async () => {
    storeUntimedAlley();
    await patchReconciliation(
      "uid-1",
      "2026-12",
      { accountBalances: { alley: 14965 } },
      new Date("2026-12-24T10:05:00.000Z"),
    );
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        "reconciliations/2026-12/accountBalancesUpdatedAt/alley":
          "2026-12-24T10:05:00.000Z",
      }),
    );
  });

  it("stamps when each holding balance was written (#1210)", async () => {
    await patchReconciliation(
      "uid-1",
      "2026-11",
      { holdingBalances: { bonds: 900 } },
      updatedAt,
    );
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        "reconciliations/2026-11/holdingBalancesUpdatedAt/bonds":
          "2026-11-30T18:00:00.000Z",
      }),
    );
  });

  it("leaves the cash time alone when no cash balance is written", async () => {
    await patchReconciliation(
      "uid-1",
      "2026-11",
      { cardBalances: { rewards: { totalBalance: 50 } } },
      updatedAt,
    );
    expect(
      Object.keys(update.mock.calls[0]?.[0] as object).filter((path) =>
        path.includes("accountBalancesUpdatedAt"),
      ),
    ).toEqual([]);
  });

  it("records a holding balance as the day's value in the same write", async () => {
    await patchReconciliation(
      "uid-1",
      "2026-11",
      { holdingBalances: { h1: 2500 }, valuesDate: "2026-11-29" },
      updatedAt,
    );
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        "holdingValues/2026-11-29_h1": {
          date: "2026-11-29",
          holdingId: "h1",
          recordedAt: "2026-11-30T18:00:00.000Z",
          value: 2500,
        },
      }),
    );
  });
});
