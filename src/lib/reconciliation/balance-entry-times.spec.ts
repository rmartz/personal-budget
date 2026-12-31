import { describe, expect, it } from "vitest";

import {
  balanceEntryTimes,
  enteredWithEdits,
} from "@/lib/reconciliation/balance-entry-times";

const enteredAt = new Date("2026-12-10T12:00:00.000Z");
const cashEnteredAt = { checking: enteredAt, savings: enteredAt };

describe("enteredWithEdits", () => {
  it("keeps the entry times when nothing is edited", () => {
    expect(enteredWithEdits(cashEnteredAt, [])).toBe(cashEnteredAt);
  });

  it("counts an unsaved balance as entered after every trade", () => {
    const entered = enteredWithEdits(cashEnteredAt, ["checking"]);
    expect(entered["checking"]?.getTime()).toBeGreaterThan(
      new Date("9999-01-01T00:00:00.000Z").getTime(),
    );
  });

  it("keeps an unedited balance's entry time beside an edited one", () => {
    const entered = enteredWithEdits(cashEnteredAt, ["checking"]);
    expect(entered["savings"]).toBe(enteredAt);
  });
});

describe("balanceEntryTimes", () => {
  const updatedAt = new Date("2026-12-12T08:00:00.000Z");

  it("keeps each stored entry time", () => {
    expect(
      balanceEntryTimes({
        accountBalances: { checking: 5 },
        accountBalancesUpdatedAt: { checking: enteredAt },
        holdingBalances: {},
        updatedAt,
      }).cash,
    ).toEqual({ checking: enteredAt });
  });

  it("counts a balance saved before entry times from the month's last write", () => {
    expect(
      balanceEntryTimes({
        accountBalances: {},
        holdingBalances: { bonds: 900 },
        updatedAt,
      }).holdings,
    ).toEqual({ bonds: updatedAt });
  });

  it("gives no times for a month with none stored", () => {
    expect(balanceEntryTimes(undefined)).toEqual({
      cash: {},
      cashDays: {},
      holdings: {},
    });
  });

  const entered = (stored: Partial<Parameters<typeof balanceEntryTimes>[0]>) =>
    balanceEntryTimes({
      accountBalances: { checking: 5 },
      holdingBalances: {},
      updatedAt,
      ...stored,
    }).cashDays;

  it("gives a cash balance the user's own entry day (#1352)", () => {
    expect(
      entered({
        accountBalancesEnteredOn: { checking: "2026-12-11" },
        accountBalancesUpdatedAt: { checking: enteredAt },
      }),
    ).toEqual({ checking: "2026-12-11" });
  });

  it("takes the earliest day its entry time could be without one", () => {
    expect(
      entered({
        accountBalancesUpdatedAt: {
          checking: new Date("2026-12-10T11:59:00.000Z"),
        },
      }),
    ).toEqual({ checking: "2026-12-09" });
  });

  it("gives no day to a balance with only the month's last write", () => {
    expect(entered({})).toEqual({});
  });
});
