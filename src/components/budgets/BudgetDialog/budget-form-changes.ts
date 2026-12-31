/** What an edit in the Budget dialog changes, for the notes it shows (#1376). */
import type {
  BudgetForm,
  EditedBudget,
} from "@/components/budgets/BudgetDialog/budget-form";
import { amountFromText } from "@/components/currency-input";
import { budgetRepeatOf } from "@/lib/budgets/budget-repeat";
import type { CalendarDay } from "@/lib/dates";

/**
 * How the typed amount differs from `budget`'s, repeating the same way:
 * another repeat has its own note. A raise on a day the Budget was created or
 * already changed gets none, since that day's changes take effect together:
 * one that undoes a cut that day gives back what the cut took.
 */
export function amountChange(
  budget: EditedBudget | undefined,
  { amount, repeat }: Pick<BudgetForm, "amount" | "repeat">,
  today: CalendarDay,
): "lowered" | "raised" | undefined {
  const typed = amountFromText(amount);
  const saved = budget?.periodAmount ?? budget?.monthlyAmount;
  if (
    budget === undefined ||
    saved === undefined ||
    typed === undefined ||
    !(typed > 0) ||
    typed === saved ||
    budgetRepeatOf(budget.cadence) !== repeat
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
