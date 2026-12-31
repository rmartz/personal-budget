/** What the Budget dialog's form opens with, new or for a budget edited. */
import {
  type BudgetForm,
  type EnteredAmount,
  latestWeekday,
} from "@/components/budgets/BudgetDialog/budget-form";
import { amountFromText, textFromAmount } from "@/components/currency-input";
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

/** How many months an amount for `repeat` covers, undefined for less than one. */
function monthsOf(repeat: BudgetRepeat): number | undefined {
  if (isFasterRepeat(repeat)) return undefined;
  return repeat === "month" ? 1 : LONGER_REPEAT_MONTHS[repeat];
}

/**
 * The amount the form shows for `repeat`, from the one last entered, typed or
 * the budget's own: that one, as it was, for the choice it was entered for.
 * Between a month and longer it is worked out, at the same monthly amount
 * (#1392). Otherwise blank, to be asked for again: an amount for a month would
 * be far too much for a week.
 */
export function amountForRepeat(
  entered: EnteredAmount,
  repeat: BudgetRepeat,
): string {
  if (entered.repeat === repeat) return entered.amount;
  const amount = amountFromText(entered.amount);
  const from = monthsOf(entered.repeat);
  const to = monthsOf(repeat);
  return amount === undefined || from === undefined || to === undefined
    ? ""
    : textFromAmount(amountOverMonths({ amount, months: from }, to));
}

/** The budget's own amount, as it was entered. */
function enteredAmountOf(budget: EditedBudget | undefined): EnteredAmount {
  const repeat = repeatChoiceOf(budget ?? {});
  // A cadence no Budget offers shows as monthly, its amount asked for again.
  if (repeat === undefined) return { amount: "", repeat: "month" };
  return {
    amount: textFromAmount(
      budget?.longerPeriod?.amount ??
        budget?.periodAmount ??
        budget?.monthlyAmount,
    ),
    repeat,
  };
}

/** The form for a new budget, or for editing `budget` on `today`. */
export function budgetFormOf(
  budget: EditedBudget | undefined,
  today: CalendarDay,
): BudgetForm {
  const cadence = budget?.cadence;
  const entered = enteredAmountOf(budget);
  const weekday =
    cadence?.unit === "week" ? calendarDayWeekday(cadence.anchorOn) : MONDAY;
  const days =
    cadence?.unit === "twiceMonthly"
      ? [calendarDayOfMonth(cadence.anchorOn), cadence.secondDay]
      : [1, 15];
  return {
    amount: entered.amount,
    cap: textFromAmount(budget?.targetAmount),
    entered,
    firstDay: String(Math.min(...days)),
    name: budget?.name ?? "",
    repeat: entered.repeat,
    secondDay: String(Math.max(...days)),
    startOn:
      cadence !== undefined && entered.repeat === "twoWeeks"
        ? weeksCadence(2, cadence.anchorOn, today).anchorOn
        : latestWeekday(weekday, today),
    weekday,
  };
}
