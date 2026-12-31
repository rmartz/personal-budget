import { describe, expect, it } from "vitest";

import { largerTarget, monthlyTargets } from "@/lib/budgets/monthly-targets";
import {
  makeBudget,
  makeInsurance,
  makeRent,
  monthlyTargetsOn,
  payRent,
  PRIOR_RENT,
  targetsOn,
} from "@/lib/budgets/monthly-targets-tests/fixtures";
import { withGoalFunding } from "@/lib/funded-savings-goals";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

describe("monthlyTargets (#1354)", () => {
  it("names the month and the next, across a year's end", () => {
    const budget = {
      ...makeBudget({ monthlyAmount: 400 }),
      fundedAmount: 0,
      owedAmount: 0,
      refills: true as const,
    };
    expect(monthlyTargets([budget], new Map(), "2026-12").budgets).toEqual({
      nextMonth: { amount: 400, month: "2027-01" },
      thisMonth: { amount: 400, month: "2026-12" },
    });
  });

  describe("a Bill", () => {
    it("adds only what earlier months left to set aside", () => {
      const opening = makeDeposit("2026-11-30", 1100);
      expect(
        targetsOn("2027-01-05", [makeInsurance(1100)], [opening]).bills,
      ).toEqual([100, 100]);
    });

    it("adds what it still owes from last month", () => {
      expect(
        targetsOn("2027-01-05", [makeRent()], [payRent("2026-12-20")]).bills,
      ).toEqual([2000, 1000]);
    });

    it("adds nothing for a due day before it was added", () => {
      expect(
        targetsOn("2026-12-28", [makeRent({ createdAt: "2026-12-22" })]).bills,
      ).toEqual([0, 1000]);
    });

    it.each([400, 1000, 1700, 5000])(
      "keeps its targets as a $%d deposit arrives",
      (amount) => {
        expect(
          targetsOn(
            "2026-12-10",
            [makeRent()],
            [makeDeposit("2026-12-05", amount)],
          ).bills,
        ).toEqual([1000, 1000]);
      },
    );

    it("adds a weekly Bill's allowance, whatever arrives", () => {
      const cleaning = makeRent({
        cadence: { anchorOn: "2026-12-04", every: 1, unit: "week" },
        createdAt: "2026-12-01",
        id: "cleaning",
        periodAmount: 100,
      });
      const before = targetsOn("2026-12-02", [cleaning]).bills;
      expect(before?.[0]).toBeGreaterThanOrEqual(434.82);
      expect(
        targetsOn("2026-12-10", [cleaning], [makeDeposit("2026-12-05", 3000)])
          .bills,
      ).toEqual(before);
    });
  });

  describe("agrees with what the ledger collects for", () => {
    it.each([
      ["a monthly Bill", makeRent()],
      ["a yearly Bill partly set aside", makeInsurance(900)],
      [
        "a Bill raised during the month",
        makeRent({
          periodAmount: 1100,
          priorSettings: { "2026-12-04": PRIOR_RENT },
        }),
      ],
    ])("%s", (_, bill) => {
      const transactions = [
        makeDeposit("2026-11-30", 900),
        makeDeposit("2026-12-05", 5000),
      ];
      const [funded] = withGoalFunding([bill], transactions, "2026-12-10");
      expect(targetsOn("2026-12-10", [bill], transactions).bills).toEqual(
        funded?.collected?.map(({ amount }) => amount),
      );
    });
  });

  it.each([
    ["all of January", 2000],
    ["part of January", 1700],
    ["none of January", 1000],
  ])(
    "keeps January's target when the month turns with %s collected",
    (_, deposit) => {
      const transactions = [
        makeDeposit("2026-12-05", deposit),
        payRent("2026-12-20"),
      ];
      expect(
        targetsOn("2026-12-31", [makeRent()], transactions).bills?.[1],
      ).toBe(1000);
      expect(
        targetsOn("2027-01-01", [makeRent()], transactions).bills?.[0],
      ).toBe(1000);
    },
  );

  it("makes up in the next month what a Bill's month ended short", () => {
    const transactions = [
      makeDeposit("2026-12-05", 700),
      payRent("2026-12-20"),
    ];
    expect(targetsOn("2027-01-01", [makeRent()], transactions).bills).toEqual([
      1300, 1000,
    ]);
  });

  describe("a Budget", () => {
    const groceries = makeBudget({ monthlyAmount: 400, targetAmount: 800 });

    it("adds its monthly amount once met, collected ahead and at its cap", () => {
      const deposits = [
        makeDeposit("2026-10-05", 5000),
        makeDeposit("2026-11-05", 5000),
        makeDeposit("2026-12-05", 5000),
      ];
      const old = { ...groceries, createdAt: "2026-10-01" };
      expect(targetsOn("2026-12-10", [old], deposits).budgets).toEqual([
        400, 400,
      ]);
    });

    it("adds its monthly amount while below zero", () => {
      const overspent = [
        makeExpense("2026-12-10", 250, { goalId: "groceries" }),
      ];
      expect(targetsOn("2027-01-05", [groceries], overspent).budgets).toEqual([
        400, 400,
      ]);
    });

    it("adds the steady amount of one with a cadence", () => {
      const weekly = makeBudget({
        cadence: { anchorOn: "2026-12-07", every: 1, unit: "week" },
        periodAmount: 100,
      });
      expect(targetsOn("2026-12-10", [weekly]).budgets).toEqual([
        434.82, 434.82,
      ]);
    });

    it("is left out without a monthly amount or a cadence", () => {
      const uncapped = makeBudget({ targetAmount: 800 });
      expect(targetsOn("2026-12-10", [uncapped]).budgets).toBeUndefined();
    });
  });

  it("keeps Bills and Budgets apart, and leaves Goals out", () => {
    const records = [
      makeRent(),
      makeBudget({ monthlyAmount: 400, targetAmount: 800 }),
      makeGoal({ id: "trip" }),
    ];
    expect(targetsOn("2026-12-10", records)).toEqual({
      bills: [1000, 1000],
      budgets: [400, 400],
    });
  });
});

describe("largerTarget (#1354)", () => {
  it.each([
    ["this month's total when it is larger", 2000, 1000, 2000],
    ["next month's total when it is larger", 108.34, 2068.34, 2068.34],
    ["the one total when both are the same", 400, 400, 400],
  ])("is %s", (_, thisMonth, nextMonth, expected) => {
    expect(
      largerTarget({
        nextMonth: { amount: nextMonth, month: "2027-01" },
        thisMonth: { amount: thisMonth, month: "2026-12" },
      }),
    ).toBe(expected);
  });

  it("is higher while a Bill catches up, and drops once it has", () => {
    const shownOn = (
      today: string,
      transactions: Parameters<typeof monthlyTargetsOn>[2],
    ) => {
      const { bills } = monthlyTargetsOn(today, [makeRent()], transactions);
      return bills && largerTarget(bills);
    };
    // December's Rent was paid with nothing set aside for it.
    const behind = [payRent("2026-12-20")];
    const caughtUp = [...behind, makeDeposit("2027-01-10", 2000)];

    expect(shownOn("2027-01-05", behind)).toBe(2000);
    expect(shownOn("2027-01-15", caughtUp)).toBe(2000);
    expect(shownOn("2027-02-05", [...caughtUp, payRent("2027-01-20")])).toBe(
      1000,
    );
  });
});
