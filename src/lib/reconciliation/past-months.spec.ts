import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import {
  makeClosedMonth,
  makeReconciliation,
} from "@/lib/reconciliation/fixtures";
import { pastMonthOf } from "@/lib/reconciliation/past-months";

const january = (enteredAt: string) =>
  makeReconciliation({
    holdingBalances: { index: 1400 },
    holdingBalancesUpdatedAt: { index: new Date(enteredAt) },
    month: "2027-01",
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

  it("has the posture a closed month closed under", () => {
    const closed = makeClosedMonth({ posture: Posture.Conservative });
    expect(
      pastMonthOf(makeReconciliation({ closed, month: "2027-01" })).posture,
    ).toBe(Posture.Conservative);
  });

  it("leaves out one entered later, which a trade may already be in", () => {
    expect(
      pastMonthOf(january("2027-02-03T12:00:00.000Z")).enteredEarly,
    ).toEqual({});
  });
});
