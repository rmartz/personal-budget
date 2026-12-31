import { describe, expect, it } from "vitest";

import {
  areDaysApart,
  assertBudgetRepeats,
  budgetRepeatOf,
  cadenceReaching,
  repeatChoiceOf,
  steadyMonthlyAmount,
  twiceMonthlyCadence,
  weeksCadence,
} from "@/lib/budgets/budget-repeat";
import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";
import type { Cadence } from "@/lib/schedule";

const every = (count: number, unit: "month" | "week"): Cadence => ({
  anchorOn: "2027-01-04",
  every: count,
  unit,
});

describe("budgetRepeatOf", () => {
  it.each([
    ["month", undefined],
    ["week", every(1, "week")],
    ["twoWeeks", every(2, "week")],
    ["twiceMonthly", twiceMonthlyCadence(1, 15, "2027-01-04")],
    [undefined, every(3, "week")],
    [undefined, every(3, "month")],
  ])("reads %s", (repeat, cadence) => {
    expect(budgetRepeatOf(cadence)).toBe(repeat);
  });
});

describe("repeatChoiceOf", () => {
  it.each([
    ["threeMonths", 3],
    ["sixMonths", 6],
    ["year", 12],
  ] as const)("reads %s from its longer period", (repeat, months) => {
    expect(repeatChoiceOf({ longerPeriod: { amount: 1200, months } })).toBe(
      repeat,
    );
  });

  it("reads a Budget with neither as monthly", () => {
    expect(repeatChoiceOf({})).toBe("month");
  });
});

describe("assertBudgetRepeats", () => {
  const quarterly = every(3, "month");
  const budget = makeGoal({ cadence: quarterly, id: "b", refills: true });

  it.each([every(1, "month"), every(3, "week"), quarterly])(
    "refuses a Budget a cadence it doesn't offer: %o",
    (cadence) => {
      expect(() => {
        assertBudgetRepeats(undefined, { cadence, refills: true });
      }).toThrow(RangeError);
    },
  );

  it("lets a Budget keep a slower one it already has", () => {
    const renamed = { ...budget, name: "Renamed" };
    expect(() => {
      assertBudgetRepeats(budget, renamed);
    }).not.toThrow();
  });

  it("leaves a Bill any cadence", () => {
    expect(() => {
      assertBudgetRepeats(undefined, {
        bill: { nextDueOn: "2027-01-04" },
        cadence: quarterly,
        refills: true,
      });
    }).not.toThrow();
  });
});

describe("weeksCadence", () => {
  it.each([
    ["a past start", "2026-11-02", "2026-12-28"],
    ["a start still to come", "2027-01-11", "2026-12-28"],
    ["a start today", "2026-12-30", "2026-12-30"],
  ])("anchors %s on its latest one", (_, startOn, anchorOn) => {
    expect(weeksCadence(2, startOn, "2026-12-30").anchorOn).toBe(anchorOn);
  });
});

describe("twiceMonthlyCadence", () => {
  it("keeps the 31st when it is picked in a shorter month", () => {
    expect(twiceMonthlyCadence(31, 15, "2027-02-10")).toEqual({
      anchorOn: "2026-12-31",
      every: 1,
      secondDay: 15,
      unit: "twiceMonthly",
    });
  });
});

describe("areDaysApart", () => {
  it.each([
    [1, 15, true],
    [27, 31, true],
    [31, 15, true],
    [28, 29, false],
    [30, 31, false],
    [5, 5, false],
  ])("says of the %i and %i: %s", (first, second, apart) => {
    expect(areDaysApart(first, second)).toBe(apart);
  });
});

describe("cadenceReaching", () => {
  it("moves the anchor back by whole periods", () => {
    expect(cadenceReaching(every(2, "week"), "2026-12-30").anchorOn).toBe(
      "2026-12-21",
    );
  });

  it("leaves a cadence that already reaches the day", () => {
    const cadence = every(1, "week");
    expect(cadenceReaching(cadence, "2027-02-01")).toBe(cadence);
  });
});

describe("steadyMonthlyAmount", () => {
  it.each([
    ["week", 434.82],
    ["twoWeeks", 217.41],
    ["twiceMonthly", 200],
  ] as const)("gives %s", (repeat, steady) => {
    expect(steadyMonthlyAmount(repeat, 100)).toBe(steady);
  });
});
