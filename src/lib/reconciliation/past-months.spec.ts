import { describe, expect, it } from "vitest";

import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";
import { pastMonthOf } from "@/lib/reconciliation/past-months";

const january = (enteredAt: string): Reconciliation => ({
  accountBalances: {},
  cardBalances: {},
  holdingBalances: { index: 1400 },
  holdingBalancesUpdatedAt: { index: new Date(enteredAt) },
  month: "2027-01",
  updatedAt: new Date("2027-01-20T12:00:00.000Z"),
});

describe("pastMonthOf", () => {
  it.each([
    ["the day before", "2026-12-31T18:00:00.000Z"],
    // Still December 31 in the evening, west of UTC.
    ["late the day before, west of UTC", "2027-01-01T06:00:00.000Z"],
  ])("has a holding balance entered %s", (_, enteredAt) => {
    expect(pastMonthOf(january(enteredAt))).toEqual({
      enteredEarly: { index: { enteredAt, value: 1400 } },
      month: "2027-01",
    });
  });

  it("leaves out one entered later, which a trade may already be in", () => {
    expect(
      pastMonthOf(january("2027-02-03T12:00:00.000Z")).enteredEarly,
    ).toEqual({});
  });
});
