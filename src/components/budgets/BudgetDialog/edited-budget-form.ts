/** What the Budget dialog's form opens with, new or for a budget edited. */
import {
  type BudgetForm,
  latestWeekday,
} from "@/components/budgets/BudgetDialog/budget-form";
import { textFromAmount } from "@/components/currency-input";
import {
  type BudgetRepeat,
  isFasterRepeat,
  LONGER_REPEAT_MONTHS,
  repeatChoiceOf,
  weeksCadence,
} from "@/lib/budgets/budget-repeat";
import { amountOverMonths } from "@/lib/budgets/longer-period";
import {
  type CalendarDay,
  calendarDayOfMonth,
  calendarDayWeekday,
} from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";

/**
 * A budget being edited. A stored one may lack an amount (one saved before
 * allowances); the form requires one before it saves.
 */
export type EditedBudget = Pick<
  BudgetLedgerSavingsGoal,
  | "cadence"
  | "longerPeriod"
  | "monthlyAmount"
  | "name"
  | "periodAmount"
  | "targetAmount"
>;

const MONDAY = 1;

/**
 * The amount the form shows for `repeat`: the budget's own when that is how it
 * repeats. Between a month and longer it is worked out, at the same monthly
 * amount (#1392). Otherwise blank: an amount for a month would be far too much
 * for a week, so it is asked for again.
 */
export function amountForRepeat(
  budget: EditedBudget | undefined,
  repeat: BudgetRepeat,
): string {
  if (budget === undefined) return "";
  const { cadence, longerPeriod, monthlyAmount, periodAmount } = budget;
  if (repeatChoiceOf(budget) === repeat)
    return textFromAmount(
      longerPeriod?.amount ?? periodAmount ?? monthlyAmount,
    );
  if (
    isFasterRepeat(repeat) ||
    cadence !== undefined ||
    monthlyAmount === undefined
  )
    return "";
  return textFromAmount(
    amountOverMonths(
      longerPeriod ?? { amount: monthlyAmount, months: 1 },
      repeat === "month" ? 1 : LONGER_REPEAT_MONTHS[repeat],
    ),
  );
}

/** The form for a new budget, or for editing `budget` on `today`. */
export function budgetFormOf(
  budget: EditedBudget | undefined,
  today: CalendarDay,
): BudgetForm {
  const cadence = budget?.cadence;
  const repeat = repeatChoiceOf(budget ?? {});
  const weekday =
    cadence?.unit === "week" ? calendarDayWeekday(cadence.anchorOn) : MONDAY;
  const days =
    cadence?.unit === "twiceMonthly"
      ? [calendarDayOfMonth(cadence.anchorOn), cadence.secondDay]
      : [1, 15];
  return {
    // A cadence no Budget offers shows as monthly, its amount asked for again.
    amount: amountForRepeat(budget, repeat ?? "month"),
    cap: textFromAmount(budget?.targetAmount),
    firstDay: String(Math.min(...days)),
    name: budget?.name ?? "",
    repeat: repeat ?? "month",
    secondDay: String(Math.max(...days)),
    startOn:
      cadence !== undefined && repeat === "twoWeeks"
        ? weeksCadence(2, cadence.anchorOn, today).anchorOn
        : latestWeekday(weekday, today),
    weekday,
  };
}
