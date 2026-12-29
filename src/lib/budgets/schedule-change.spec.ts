import { describe, expect, it } from "vitest";

import { fundingTier, passedOverCents } from "@/lib/budgets/cadence-allowance";
import {
  dueDaysBeforeChange,
  scheduleChangeIn,
} from "@/lib/budgets/schedule-change";
import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";
import type { Cadence } from "@/lib/schedule";

const monthlyOn = (anchorOn: string): Cadence => ({
  anchorOn,
  every: 1,
  unit: "month",
});

/** A $100 monthly Bill moved from one day of the month to another. */
function rescheduled(from: string, before: string, after: string) {
  const bill = makeGoal({
    bill: { isFixed: true, nextDueOn: "2027-01-01" },
    cadence: monthlyOn(after),
    createdAt: "2026-10-01",
    id: "rent",
    periodAmount: 100,
    priorSettings: {
      [from]: { cadence: monthlyOn(before), periodAmount: 100, priority: 1 },
    },
    refills: true,
  });
  delete bill.targetAmount;
  return bill;
}

describe("a Bill rescheduled part way through a month (#1291)", () => {
  // Monthly on the 25th, moved on Dec 20 to the 5th: December's Dec 25
  // payment is gone and its Dec 5 one was never written.
  describe("to a day already gone", () => {
    const bill = rescheduled("2026-12-20", "2026-10-25", "2026-11-05");

    it("counts the new schedule's earlier due day as held", () => {
      expect(passedOverCents(bill, "2026-12-28")).toBe(10_000);
    });

    it("is not due this month", () => {
      expect(fundingTier(bill, "2026-12-28", "now")).toBe(2);
    });
  });

  // Monthly on the 5th, posted Dec 5, moved on Dec 10 to the 25th:
  // December pays both.
  describe("after the old day's payment", () => {
    const bill = rescheduled("2026-12-10", "2026-10-05", "2026-10-25");

    it("counts the old schedule's payment as still to fund", () => {
      expect(passedOverCents(bill, "2026-12-28")).toBe(-10_000);
    });

    it("is due this month", () => {
      expect(fundingTier(bill, "2026-12-28", "now")).toBe(0);
    });
  });

  // Monthly on the 20th, moved on Dec 20 to the 5th: the Dec 20 payment
  // stays and posts, and the Dec 5 one was never written.
  describe("on the old schedule's due day", () => {
    const bill = rescheduled("2026-12-20", "2026-10-20", "2026-11-05");

    it("counts the change day's payment as still to fund", () => {
      expect(passedOverCents(bill, "2026-12-28")).toBe(0);
    });

    it("is due this month", () => {
      expect(fundingTier(bill, "2026-12-28", "now")).toBe(0);
    });
  });

  // Paid Dec 5, moved on Dec 10 to the 3rd: December's payment was due.
  it("is due this month when both days have passed", () => {
    const bill = rescheduled("2026-12-10", "2026-10-05", "2026-10-03");
    expect(fundingTier(bill, "2026-12-28", "now")).toBe(0);
  });

  it("counts a change day both schedules share once", () => {
    const bill = rescheduled("2026-12-20", "2026-10-20", "2026-11-20");
    expect(passedOverCents(bill, "2026-12-28")).toBe(0);
  });

  // $100 monthly on the 20th, changed on Dec 20 to $50 every 2 weeks from
  // Dec 20: the Dec 20 payment stays the old $100 one, so December needs
  // $100 rather than the new schedule's $50.
  it("funds a shared change day at the old payment's amount", () => {
    const bill = makeGoal({
      bill: { isFixed: true, nextDueOn: "2027-01-03" },
      cadence: { anchorOn: "2026-12-20", every: 2, unit: "week" },
      createdAt: "2026-10-01",
      id: "rent",
      periodAmount: 50,
      priorSettings: {
        "2026-12-20": {
          cadence: monthlyOn("2026-10-20"),
          periodAmount: 100,
          priority: 1,
        },
      },
      refills: true,
    });
    delete bill.targetAmount;
    expect(passedOverCents(bill, "2026-12-28")).toBe(-5_000);
  });

  it("changes nothing the month after", () => {
    const bill = rescheduled("2026-12-20", "2026-10-25", "2026-11-05");
    expect(passedOverCents(bill, "2027-01-10")).toBe(0);
  });
});

describe("scheduleChangeIn (#1291)", () => {
  const settings = (anchorOn: string) => ({
    cadence: monthlyOn(anchorOn),
    periodAmount: 100,
    priority: 1,
  });

  it("picks the latest change in the month", () => {
    const change = scheduleChangeIn(
      {
        priorSettings: {
          "2026-12-05": settings("2026-10-01"),
          "2026-12-15": settings("2026-10-10"),
        },
      },
      monthlyOn("2026-10-20"),
      "2026-12-28",
    );
    expect(change?.from).toBe("2026-12-15");
  });

  it("ignores a change in an earlier month", () => {
    expect(
      scheduleChangeIn(
        { priorSettings: { "2026-11-20": settings("2026-10-01") } },
        monthlyOn("2026-10-20"),
        "2026-12-28",
      ),
    ).toBeUndefined();
  });

  it("ignores a change after the day asked about", () => {
    expect(
      scheduleChangeIn(
        { priorSettings: { "2026-12-20": settings("2026-10-01") } },
        monthlyOn("2026-10-20"),
        "2026-12-10",
      ),
    ).toBeUndefined();
  });

  it("ignores a change that kept the schedule", () => {
    expect(
      scheduleChangeIn(
        { priorSettings: { "2026-12-20": settings("2026-10-20") } },
        monthlyOn("2026-10-20"),
        "2026-12-28",
      ),
    ).toBeUndefined();
  });

  it("has none when the record had no schedule before", () => {
    expect(
      scheduleChangeIn(
        { priorSettings: { "2026-12-20": { priority: 1 } } },
        monthlyOn("2026-10-20"),
        "2026-12-28",
      ),
    ).toBeUndefined();
  });
});

describe("dueDaysBeforeChange (#1291)", () => {
  const change = {
    before: { cadence: monthlyOn("2026-10-05"), periodCents: 10_000 },
    from: "2026-12-10",
  };

  it("lists the old schedule's due days before the change", () => {
    expect(dueDaysBeforeChange(monthlyOn("2026-10-08"), change).before).toEqual(
      ["2026-12-05"],
    );
  });

  it("lists the new schedule's due days before the change", () => {
    expect(
      dueDaysBeforeChange(monthlyOn("2026-10-08"), change).inForce,
    ).toEqual(["2026-12-08"]);
  });
});
