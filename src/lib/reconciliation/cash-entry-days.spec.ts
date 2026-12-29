import { describe, expect, it } from "vitest";

import {
  cashEntryDays,
  entryDaysWithEdits,
} from "@/lib/reconciliation/cash-entry-days";
import { makeReconciliation } from "@/lib/reconciliation/fixtures";

const month = { accountBalances: { a: 100 }, month: "2026-12" };

describe("cashEntryDays", () => {
  it("has no days for a month with nothing stored", () => {
    expect(cashEntryDays(undefined)).toEqual({});
  });

  it("reads the user's own day", () => {
    expect(
      cashEntryDays(
        makeReconciliation({
          ...month,
          accountBalancesEnteredOn: { a: "2026-12-15" },
          accountBalancesUpdatedAt: { a: new Date("2026-12-16T03:00:00.000Z") },
        }),
      ),
    ).toEqual({ a: "2026-12-15" });
  });

  it("takes a balance saved before days were from its own time", () => {
    // 03:00 UTC is still the 15th in UTC−12.
    expect(
      cashEntryDays(
        makeReconciliation({
          ...month,
          accountBalancesUpdatedAt: { a: new Date("2026-12-16T03:00:00.000Z") },
        }),
      ),
    ).toEqual({ a: "2026-12-15" });
  });

  it("takes a balance with no time from the month's", () => {
    expect(
      cashEntryDays(
        makeReconciliation({
          ...month,
          updatedAt: new Date("2026-12-09T18:00:00.000Z"),
        }),
      ),
    ).toEqual({ a: "2026-12-09" });
  });

  it("takes a balance with no time at all from the month's first day", () => {
    expect(
      cashEntryDays(makeReconciliation({ ...month, updatedAt: undefined })),
    ).toEqual({ a: "2026-12-01" });
  });

  it("has no day for a day left behind by a cleared balance", () => {
    expect(
      cashEntryDays(
        makeReconciliation({
          ...month,
          accountBalances: {},
          accountBalancesEnteredOn: { a: "2026-12-15" },
        }),
      ),
    ).toEqual({});
  });
});

describe("entryDaysWithEdits", () => {
  const days = { a: "2026-12-10" };
  const today = "2026-12-20";

  it("keeps the day of a balance not edited", () => {
    expect(entryDaysWithEdits(days, { a: 5 }, { a: 5 }, today)).toEqual(days);
  });

  it("counts an edited balance as entered today", () => {
    expect(entryDaysWithEdits(days, { a: 5 }, { a: 6 }, today)).toEqual({
      a: today,
    });
  });

  it("counts a first balance as entered today", () => {
    expect(entryDaysWithEdits({}, {}, { a: 6 }, today)).toEqual({ a: today });
  });

  it("has no day for a cleared balance", () => {
    expect(entryDaysWithEdits(days, { a: 5 }, { a: undefined }, today)).toEqual(
      {},
    );
  });
});
