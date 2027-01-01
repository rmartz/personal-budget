/** What an edit in the Budget dialog changes, for the notes it shows (#1376). */
import {
  type BudgetForm,
  budgetFormOf,
  type EditedBudget,
} from "@/components/budgets/BudgetDialog/budget-form";
import { amountFromText } from "@/components/currency-input";
import { budgetRepeatOf } from "@/lib/budgets/budget-repeat";
import { type CalendarDay, calendarDayMonth, dayBefore } from "@/lib/dates";

/**
 * Whether saving `budget` may rewrite it as if it was created that way, when
 * nothing was spent from it (`removableBudget`): through the month it was
 * created in, and the day after while that month is still open somewhere. The
 * form can't tell if anything was spent, so it says nothing of what is kept.
 */
function isMaybeNew({ createdAt }: EditedBudget, today: CalendarDay): boolean {
  return (
    createdAt !== undefined &&
    calendarDayMonth(dayBefore(today)) <= calendarDayMonth(createdAt)
  );
}

/** Whether `form` starts `budget`'s periods on other days. */
function isStartChanged(
  budget: EditedBudget,
  form: BudgetForm,
  today: CalendarDay,
): boolean {
  const saved = budgetFormOf(budget, today);
  return (["firstDay", "secondDay", "startOn", "weekday"] as const).some(
    (field) => form[field] !== saved[field],
  );
}

/** Whether another way to repeat is picked that keeps what `budget` has left. */
export function isRepeatChanged(
  budget: EditedBudget | undefined,
  { repeat }: Pick<BudgetForm, "repeat">,
  today: CalendarDay,
): boolean {
  return (
    budget !== undefined &&
    budgetRepeatOf(budget.cadence) !== repeat &&
    !isMaybeNew(budget, today)
  );
}

/**
 * How the typed amount differs from `budget`'s, repeating the same way:
 * another repeat has its own note. A raise on a day the Budget was created or
 * already changed gets none, since that day's changes take effect together, nor
 * does an amount that may rewrite it (`isMaybeNew`): a lower one, or one saved
 * with other days, which can ask for less to start with.
 */
export function amountChange(
  budget: EditedBudget | undefined,
  form: BudgetForm,
  today: CalendarDay,
): "lowered" | "raised" | undefined {
  const typed = amountFromText(form.amount);
  const saved = budget?.periodAmount ?? budget?.monthlyAmount;
  if (
    budget === undefined ||
    saved === undefined ||
    typed === undefined ||
    !(typed > 0) ||
    typed === saved ||
    budgetRepeatOf(budget.cadence) !== form.repeat ||
    (isMaybeNew(budget, today) &&
      (typed < saved || isStartChanged(budget, form, today)))
  )
    return undefined;
  if (typed < saved) return "lowered";
  return budget.createdAt === today ||
    budget.priorSettings?.[today] !== undefined
    ? undefined
    : "raised";
}

/** Whether the typed cap is below `budget`'s, or its first one. */
export function isCapLowered(
  budget: EditedBudget | undefined,
  cap: string,
): boolean {
  const typed = amountFromText(cap);
  return (
    budget !== undefined &&
    typed !== undefined &&
    typed >= 0 &&
    typed < (budget.targetAmount ?? Infinity)
  );
}
