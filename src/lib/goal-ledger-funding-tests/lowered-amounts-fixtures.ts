import { computeBudgetFigures } from "@/lib/budgets/budget-figures";
import { budgetOpeningCost } from "@/lib/budgets/budget-opening";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import type { SavingsGoalSettings } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import type { Cadence } from "@/lib/schedule";

export const CREATED = "2027-01-04";

/** An amount, and how it repeats: monthly without a cadence. */
export interface Amount {
  amount: number;
  cadence?: Cadence;
  cap?: number;
}

type Dated = readonly [CalendarDay, number];

/** A Budget whose settings change, beside others that wait for money. */
export interface Scenario {
  /** Its settings from each day they changed on. */
  changes?: readonly (readonly [CalendarDay, Amount])[];
  /** The days it was closed and reopened. */
  closed?: { closedAt: CalendarDay; reopenedAt: CalendarDay };
  /** What the Ledger takes in; just the opening by default. */
  deposits?: readonly Dated[];
  /** Ledger expenses that name no record. */
  expenses?: readonly Dated[];
  first: Amount;
  /** What the Ledger starts with, if not the Budget's whole opening. */
  opensWith?: number;
  spending?: readonly Dated[];
}

function settingsOf({ amount, cadence, cap }: Amount): SavingsGoalSettings {
  return {
    priority: 1,
    ...(cadence === undefined
      ? { monthlyAmount: amount }
      : { cadence, periodAmount: amount }),
    ...(cap === undefined ? {} : { targetAmount: cap }),
  };
}

/** The Budget as saved after all of `changes`. */
function makeChangedBudget({ changes = [], closed, first }: Scenario) {
  const seen = [first, ...changes.map(([, change]) => change)];
  const budget = {
    ...makeGoal({ id: "groceries" }),
    closedPeriods: closed === undefined ? [] : [closed],
    createdAt: CREATED,
    openingAmount:
      first.cadence === undefined
        ? first.amount
        : budgetOpeningCost(
            { cadence: first.cadence, periodAmount: first.amount },
            CREATED,
          ),
    priorSettings: Object.fromEntries(
      changes.map(([day], index) => [day, settingsOf(seen[index] ?? first)]),
    ),
    refills: true as const,
    ...settingsOf(seen.at(-1) ?? first),
  };
  if (seen.at(-1)?.cap === undefined) delete budget.targetAmount;
  return budget;
}

const toCent = (amount: number) => Math.round(amount * 100) / 100;

/**
 * What the Budget holds and has left on `day`, and what "rent" ($500 a month)
 * and the Goal behind it hold. `total` is the whole Ledger.
 */
export function figuresOn(day: CalendarDay, scenario: Scenario) {
  const { deposits = [], expenses = [], spending = [] } = scenario;
  const budget = makeChangedBudget(scenario);
  const rent = makeGoal({
    createdAt: "2027-01-05",
    id: "rent",
    monthlyAmount: 500,
    priority: 2,
    refills: true,
  });
  delete rent.targetAmount;
  const month = calendarDayMonth(day);
  const past = spending.filter(([on]) => on <= day);
  const { collected, funded, inflows, periods, unassigned } =
    computeLedgerGoalFunding(
      [
        budget,
        rent,
        makeGoal({
          createdAt: "2027-01-05",
          id: "trip",
          priority: 3,
          targetAmount: 50_000,
        }),
      ],
      [
        makeDeposit(CREATED, scenario.opensWith ?? budget.openingAmount),
        ...deposits.map(([on, amount]) => makeDeposit(on, amount)),
        ...expenses.map(([on, amount]) => makeExpense(on, amount)),
        ...past.map(([on, amount]) =>
          makeGoalPurchase("groceries", on, amount),
        ),
      ].filter((tx) => tx.date <= day),
      undefined,
      month,
      day,
    );
  const total = (list: readonly Dated[]) =>
    list.reduce((sum, [, amount]) => sum + amount, 0);
  const spent = total(past);
  const fundedAmount = funded["groceries"] ?? NaN;
  const { availableAmount, carriedOverAmount, collectingAmount } =
    computeBudgetFigures(
      {
        collected: collected["groceries"],
        fundedAmount,
        monthlyAmount: budget.monthlyAmount,
        period: periods["groceries"],
        targetAmount: budget.targetAmount,
      },
      spent,
      month,
      total(past.filter(([on]) => calendarDayMonth(on) === month)),
    );
  return {
    ahead: collectingAmount,
    carriedOver: carriedOverAmount,
    held: toCent(fundedAmount - spent),
    inflows,
    left: availableAmount,
    rent: toCent(funded["rent"] ?? NaN),
    total: toCent(
      Object.values(funded).reduce((sum, amount) => sum + amount, 0) +
        unassigned -
        spent,
    ),
    trip: toCent(funded["trip"] ?? NaN),
  };
}
