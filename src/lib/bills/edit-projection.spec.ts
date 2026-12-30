import { describe, expect, it } from "vitest";

import { projectedFromAfterEdit } from "@/lib/bills/edit-projection";
import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";
import type { Cadence } from "@/lib/schedule";

const monthlyOn = (anchorOn: string): Cadence => ({
  anchorOn,
  every: 1,
  unit: "month",
});

/** A $100 monthly Bill due on the 1st, its Dec 1 payment written. */
function rent() {
  const bill = makeGoal({
    bill: { isFixed: true, nextDueOn: "2027-01-01" },
    cadence: monthlyOn("2026-10-01"),
    createdAt: "2026-10-01",
    id: "rent",
    periodAmount: 100,
    refills: true,
  });
  delete bill.targetAmount;
  return bill;
}

describe("projectedFromAfterEdit (#1291)", () => {
  // Moved on Dec 15 to the 20th: December pays Dec 1 and Dec 20.
  it("takes off the old schedule's payment this month", () => {
    expect(
      projectedFromAfterEdit(
        rent(),
        { heldBeforeAmount: 0, paidThisMonthAmount: 100 },
        { cadence: monthlyOn("2026-10-20"), periodAmount: 100 },
        "2026-12-15",
      ),
    ).toBe(-100);
  });

  it("is the amount held before for the same schedule", () => {
    expect(
      projectedFromAfterEdit(
        rent(),
        { heldBeforeAmount: 40, paidThisMonthAmount: 100 },
        { cadence: monthlyOn("2026-10-01"), periodAmount: 100 },
        "2026-12-15",
      ),
    ).toBe(40);
  });

  it.each([
    ["gives back what a lower amount leaves over", 0, 50],
    ["leaves room for what it paid this month", 30, 80],
  ])("%s", (_, paidThisMonthAmount, expected) => {
    expect(
      projectedFromAfterEdit(
        rent(),
        { heldBeforeAmount: 100, paidThisMonthAmount },
        { cadence: monthlyOn("2026-10-01"), periodAmount: 50 },
        "2026-12-15",
      ),
    ).toBe(expected);
  });
});
