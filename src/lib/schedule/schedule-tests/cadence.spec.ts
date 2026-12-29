import { describe, expect, it } from "vitest";

import type { Cadence } from "@/lib/schedule";
import {
  assertValidCadence,
  dueDaysBetween,
  monthsLeftUntilDue,
  nextDueDay,
  periodsStartingIn,
} from "@/lib/schedule";

function monthly(anchorOn: string, every = 1): Cadence {
  return { anchorOn, every, unit: "month" };
}

describe("dueDaysBetween for month cadences", () => {
  it("keeps the anchor's day of the month", () => {
    expect(
      dueDaysBetween(monthly("2027-01-12"), "2027-01-01", "2027-03-31"),
    ).toEqual(["2027-01-12", "2027-02-12", "2027-03-12"]);
  });

  it("moves the 31st to a shorter month's last day, and back", () => {
    expect(
      dueDaysBetween(monthly("2027-01-31"), "2027-01-01", "2027-05-31"),
    ).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
      "2027-05-31",
    ]);
  });

  it("moves the 30th to February 29 in a leap year", () => {
    expect(
      dueDaysBetween(monthly("2028-01-30"), "2028-02-01", "2028-02-29"),
    ).toEqual(["2028-02-29"]);
  });

  it("moves the 29th to February 28 in a non-leap year", () => {
    expect(
      dueDaysBetween(monthly("2027-01-29"), "2027-02-01", "2027-02-28"),
    ).toEqual(["2027-02-28"]);
  });

  it("moves the 29th to February 28 in a century year that isn't leap", () => {
    expect(
      dueDaysBetween(monthly("2099-12-29"), "2100-02-01", "2100-02-28"),
    ).toEqual(["2100-02-28"]);
  });

  it("keeps February 29 in a year divisible by 400", () => {
    expect(
      dueDaysBetween(monthly("2399-12-31"), "2400-02-01", "2400-02-29"),
    ).toEqual(["2400-02-29"]);
  });

  it("falls due every N months from the anchor's month", () => {
    expect(
      dueDaysBetween(monthly("2027-03-03", 6), "2027-01-01", "2028-12-31"),
    ).toEqual(["2027-03-03", "2027-09-03", "2028-03-03", "2028-09-03"]);
  });

  it("is never due before the anchor", () => {
    expect(
      dueDaysBetween(monthly("2027-03-15"), "2027-01-01", "2027-03-14"),
    ).toEqual([]);
  });

  it("includes both ends of the range", () => {
    expect(
      dueDaysBetween(monthly("2027-01-05"), "2027-02-05", "2027-03-05"),
    ).toEqual(["2027-02-05", "2027-03-05"]);
  });
});

describe("dueDaysBetween for week cadences", () => {
  it("falls due every week from the anchor, across a year end", () => {
    const cadence: Cadence = { anchorOn: "2026-12-18", every: 1, unit: "week" };
    expect(dueDaysBetween(cadence, "2026-12-20", "2027-01-10")).toEqual([
      "2026-12-25",
      "2027-01-01",
      "2027-01-08",
    ]);
  });

  it("falls due every 2 weeks from the anchor", () => {
    const cadence: Cadence = { anchorOn: "2027-01-01", every: 2, unit: "week" };
    expect(dueDaysBetween(cadence, "2027-01-02", "2027-02-28")).toEqual([
      "2027-01-15",
      "2027-01-29",
      "2027-02-12",
      "2027-02-26",
    ]);
  });
});

describe("dueDaysBetween twice a month on the 15th and 31st", () => {
  const cadence: Cadence = {
    anchorOn: "2027-01-15",
    every: 1,
    secondDay: 31,
    unit: "twiceMonthly",
  };

  it("moves the 31st to each shorter month's end", () => {
    expect(dueDaysBetween(cadence, "2027-01-01", "2027-04-30")).toEqual([
      "2027-01-15",
      "2027-01-31",
      "2027-02-15",
      "2027-02-28",
      "2027-03-15",
      "2027-03-31",
      "2027-04-15",
      "2027-04-30",
    ]);
  });

  it("moves the 31st to February 29 in a leap year", () => {
    expect(dueDaysBetween(cadence, "2028-02-01", "2028-02-29")).toEqual([
      "2028-02-15",
      "2028-02-29",
    ]);
  });

  it("starts on the anchor, even when the second day comes first", () => {
    const fromTheFifteenth: Cadence = {
      anchorOn: "2027-01-15",
      every: 1,
      secondDay: 1,
      unit: "twiceMonthly",
    };
    expect(
      dueDaysBetween(fromTheFifteenth, "2027-01-01", "2027-02-28"),
    ).toEqual(["2027-01-15", "2027-02-01", "2027-02-15"]);
  });

  it("counts two days that move to the same month end once", () => {
    const thirtiethAndThirtyFirst: Cadence = {
      anchorOn: "2027-01-30",
      every: 1,
      secondDay: 31,
      unit: "twiceMonthly",
    };
    expect(periodsStartingIn(thirtiethAndThirtyFirst, "2027-02")).toEqual([
      "2027-02-28",
    ]);
  });
});

describe("periodsStartingIn", () => {
  it("counts a week that starts on the 29th in the month of the 29th", () => {
    const cadence: Cadence = { anchorOn: "2027-01-01", every: 1, unit: "week" };
    expect(periodsStartingIn(cadence, "2027-01")).toEqual([
      "2027-01-01",
      "2027-01-08",
      "2027-01-15",
      "2027-01-22",
      "2027-01-29",
    ]);
  });

  it("has none in a month between due months", () => {
    expect(periodsStartingIn(monthly("2027-03-03", 3), "2027-04")).toEqual([]);
  });
});

describe("monthsLeftUntilDue", () => {
  const everySixMonths = monthly("2027-03-03", 6);

  it("counts the due month: 3 from January to March", () => {
    expect(monthsLeftUntilDue(everySixMonths, "2027-01")).toBe(3);
  });

  it("is 1 in the due month itself", () => {
    expect(monthsLeftUntilDue(everySixMonths, "2027-03")).toBe(1);
  });

  it("counts to the next due month after a payment", () => {
    expect(monthsLeftUntilDue(everySixMonths, "2027-04")).toBe(6);
  });

  it("counts a due day earlier in the month as this month", () => {
    expect(monthsLeftUntilDue(monthly("2027-01-01"), "2027-05")).toBe(1);
  });

  it("counts to a yearly anchor more than a year ahead", () => {
    expect(monthsLeftUntilDue(monthly("2028-06-01", 12), "2027-01")).toBe(18);
  });
});

describe("nextDueDay", () => {
  it("is the first due day on or after the day", () => {
    expect(nextDueDay(monthly("2027-01-31"), "2027-03-01")).toBe("2027-03-31");
  });

  it("is the day itself when it is due", () => {
    expect(nextDueDay(monthly("2027-01-31"), "2027-02-28")).toBe("2027-02-28");
  });

  it("is the anchor when the day comes before it", () => {
    const cadence: Cadence = { anchorOn: "2028-05-05", every: 2, unit: "week" };
    expect(nextDueDay(cadence, "2027-01-01")).toBe("2028-05-05");
  });
});

describe("assertValidCadence", () => {
  it.each([0, -1, 1.5])("rejects every = %s", (every) => {
    expect(() => {
      assertValidCadence({ anchorOn: "2027-01-01", every, unit: "week" });
    }).toThrow(RangeError);
  });

  it.each([0, 32, 15])("rejects a second day of %i with the 15th", (day) => {
    expect(() => {
      assertValidCadence({
        anchorOn: "2027-01-15",
        every: 1,
        secondDay: day,
        unit: "twiceMonthly",
      });
    }).toThrow(RangeError);
  });

  it("rejects an unknown unit", () => {
    const stored = { anchorOn: "2027-01-01", every: 1, unit: "day" };
    expect(() => {
      assertValidCadence(stored as unknown as Cadence);
    }).toThrow(RangeError);
  });

  it("rejects an anchor that isn't a real day", () => {
    expect(() => {
      assertValidCadence({ anchorOn: "2027-02-30", every: 1, unit: "month" });
    }).toThrow(RangeError);
  });

  it("rejects twice a month with every other than 1", () => {
    const stored = {
      anchorOn: "2027-01-15",
      every: 2,
      secondDay: 31,
      unit: "twiceMonthly",
    };
    expect(() => {
      assertValidCadence(stored as unknown as Cadence);
    }).toThrow(RangeError);
  });

  it("accepts the 15th and the 31st", () => {
    expect(() => {
      assertValidCadence({
        anchorOn: "2027-01-15",
        every: 1,
        secondDay: 31,
        unit: "twiceMonthly",
      });
    }).not.toThrow();
  });
});
