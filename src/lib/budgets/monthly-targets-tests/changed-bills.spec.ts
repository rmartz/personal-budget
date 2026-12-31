import { describe, expect, it } from "vitest";

import {
  makeInsurance,
  makeRent,
  payRent,
  PRIOR_RENT,
  targetsOn,
} from "@/lib/budgets/monthly-targets-tests/fixtures";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

describe("monthlyTargets of a Bill changed during the month (#1354)", () => {
  // Lowering an amount gives back what the Bill holds past its new cap.
  describe("a Bill whose amount goes down during December", () => {
    const november = [makeDeposit("2026-11-05", 1000), payRent("2026-11-20")];
    const lowered = (day: string, periodAmount: number) =>
      makeRent({
        createdAt: "2026-11-01",
        periodAmount,
        priorSettings: { [day]: PRIOR_RENT },
      });

    it.each([0, 1000, 2000])(
      "adds its new amount with $%d deposited",
      (amount) => {
        const deposits = amount > 0 ? [makeDeposit("2026-12-02", amount)] : [];
        expect(
          targetsOn(
            "2026-12-10",
            [lowered("2026-12-10", 500)],
            [...november, ...deposits],
          ).bills,
        ).toEqual([500, 500]);
      },
    );

    it.each([1000, 1200, 3000])(
      "carries what its payment left into January with $%d deposited",
      (amount) => {
        const transactions = [
          ...november,
          makeDeposit("2026-12-02", amount),
          makeExpense("2026-12-20", 900, {
            billDueOn: "2026-12-20",
            goalId: "rent",
          }),
        ];
        expect(
          targetsOn("2027-01-01", [lowered("2026-12-22", 900)], transactions)
            .bills,
        ).toEqual([800, 900]);
      },
    );
  });

  it("needs again what a lowered amount gave back, once raised", () => {
    const yearly = { ...makeInsurance(1100).cadence, every: 12 } as const;
    const settings = (periodAmount: number) => ({
      cadence: { ...yearly, unit: "month" as const, anchorOn: "2027-01-20" },
      periodAmount,
      priority: 1,
    });
    const insurance = {
      ...makeInsurance(1100),
      priorSettings: {
        "2027-01-05": settings(1200),
        "2027-01-07": settings(600),
      },
    };
    expect(
      targetsOn("2027-01-08", [insurance], [makeDeposit("2026-11-30", 1100)])
        .bills,
    ).toEqual([600, 100]);
  });

  it("keeps what a payment this month left when its schedule changes", () => {
    const cleaning = makeRent({
      cadence: { anchorOn: "2027-01-20", every: 12, unit: "month" },
      id: "cleaning",
      openingAmount: 800,
      periodAmount: 300,
      priorSettings: {
        "2026-12-18": {
          cadence: { anchorOn: "2026-12-11", every: 2, unit: "week" },
          periodAmount: 300,
          priority: 1,
        },
      },
    });
    expect(
      targetsOn(
        "2026-12-18",
        [cleaning],
        [
          makeDeposit("2026-11-30", 800),
          makeExpense("2026-12-11", 300, {
            billDueOn: "2026-12-11",
            goalId: "cleaning",
          }),
        ],
      ).bills,
    ).toEqual([0, 0]);
  });

  it("counts only what its cap keeps of money set aside when added", () => {
    const rent = makeRent({ createdAt: "2026-12-01", openingAmount: 2200 });
    const opening = makeDeposit("2026-11-30", 2200);
    expect(targetsOn("2026-12-10", [rent], [opening]).bills).toEqual(
      targetsOn("2026-12-10", [rent], [opening, makeDeposit("2026-12-05", 500)])
        .bills,
    );
  });

  it("ignores a change dated after the month", () => {
    const insurance = makeInsurance(1100);
    const goal = makeGoal({
      createdAt: "2026-12-01",
      id: "trip",
      priorSettings: { "2027-01-01": { priority: 2, targetAmount: 50 } },
    });
    const deposit = [makeDeposit("2026-11-30", 1100)];
    expect(targetsOn("2026-12-31", [insurance, goal], deposit).bills).toEqual(
      targetsOn("2026-12-31", [insurance], deposit).bills,
    );
  });
});
