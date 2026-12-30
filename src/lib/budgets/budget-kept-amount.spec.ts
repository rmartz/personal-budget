import { describe, expect, it } from "vitest";

import { computeBudgetFigures } from "@/lib/budgets/budget-figures";
import { budgetOpeningCost } from "@/lib/budgets/budget-opening";
import { weeksCadence } from "@/lib/budgets/budget-repeat";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const CREATED = "2026-12-30";

/** An $80 every-2-weeks Budget on `day`, after spending `spent` that day. */
function figuresOn(day: CalendarDay, spent = 0) {
  const settings = {
    cadence: weeksCadence(2, "2027-01-01", CREATED),
    periodAmount: 80,
  };
  const budget = makeGoal({
    ...settings,
    createdAt: CREATED,
    id: "fuel",
    openingAmount: budgetOpeningCost(settings, CREATED),
    refills: true,
  });
  delete budget.targetAmount;
  const month = calendarDayMonth(day);
  const { collected, funded, periods } = computeLedgerGoalFunding(
    [budget],
    [
      makeDeposit(CREATED, 5000),
      ...(spent > 0 ? [makeGoalPurchase("fuel", day, spent)] : []),
    ],
    undefined,
    month,
    day,
  );
  const fundedAmount = funded["fuel"] ?? NaN;
  return {
    held: fundedAmount - spent,
    ...computeBudgetFigures(
      { collected: collected["fuel"], fundedAmount, period: periods["fuel"] },
      spent,
      month,
      spent,
    ),
  };
}

describe("computeBudgetFigures — money kept for later periods (#1307)", () => {
  it("shows what a new Budget holds past its first period's amount", () => {
    expect(figuresOn(CREATED)).toMatchObject({
      availableAmount: 80,
      keptAmount: 72.84,
    });
  });

  it("shows only what it still holds after spending ahead", () => {
    expect(figuresOn(CREATED, 100)).toMatchObject({
      availableAmount: -20,
      keptAmount: 52.84,
    });
  });

  it.each<[string, CalendarDay, number]>([
    ["on its first day", CREATED, 0],
    ["on the day a period starts", "2027-01-15", 0],
    ["after spending some of a period", "2027-01-05", 30],
    ["after spending past a period", "2027-01-05", 200],
  ])("adds up with the rest to what it holds %s", (_, day, spent) => {
    const { availableAmount, collectingAmount, held, keptAmount } = figuresOn(
      day,
      spent,
    );
    expect(
      Math.max(0, availableAmount) + keptAmount + collectingAmount,
    ).toBeCloseTo(held, 2);
  });
});
