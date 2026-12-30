import { describe, expect, it } from "vitest";

import { nextDueOf, withDayOfMonth } from "@/lib/bills/bill-next-due";
import { nextDueDay } from "@/lib/schedule";

describe("nextDueOf (#1340)", () => {
  it("reads a month-end Bill's day as the 31st in a shorter month", () => {
    expect(
      nextDueOf(
        { anchorOn: "2026-08-31", every: 1, unit: "month" },
        "2027-02-10",
      ),
    ).toEqual({ dayOfMonth: 31, nextDueOn: "2027-02-28" });
  });

  it("counts a payment due today", () => {
    expect(
      nextDueOf(
        { anchorOn: "2026-12-07", every: 1, unit: "week" },
        "2027-01-11",
      ).nextDueOn,
    ).toBe("2027-01-11");
  });

  it.each([
    {
      dayOfMonth: 1,
      nextDueOn: "2027-02-01",
      otherDay: 15,
      today: "2027-01-20",
    },
    {
      dayOfMonth: 15,
      nextDueOn: "2027-01-15",
      otherDay: 1,
      today: "2027-01-10",
    },
  ])(
    "twice a month, names the other day when next due on $nextDueOn",
    ({ today, ...expected }) => {
      expect(
        nextDueOf(
          {
            anchorOn: "2026-12-01",
            every: 1,
            secondDay: 15,
            unit: "twiceMonthly",
          },
          today,
        ),
      ).toEqual(expected);
    },
  );
});

describe("withDayOfMonth (#1340)", () => {
  it("keeps the 31st when the next payment falls in February", () => {
    const quarterly = withDayOfMonth(
      { anchorOn: "2027-02-28", every: 3, unit: "month" },
      31,
      "2027-02-10",
    );
    expect([
      nextDueDay(quarterly, "2027-02-10"),
      nextDueDay(quarterly, "2027-03-01"),
    ]).toEqual(["2027-02-28", "2027-05-31"]);
  });

  it("falls back to the due day when its cycle never has that day", () => {
    const yearly = {
      anchorOn: "2027-02-28",
      every: 12,
      unit: "month",
    } as const;
    expect(withDayOfMonth(yearly, 31, "2027-02-10")).toEqual(yearly);
  });

  it("falls back to the due day when an earlier month's payment is still to come", () => {
    const monthly = {
      anchorOn: "2027-02-28",
      every: 1,
      unit: "month",
    } as const;
    expect(withDayOfMonth(monthly, 31, "2027-01-10")).toEqual(monthly);
  });
});
