import {
  type GoalPickerOption,
  goalPickerOptionsOf,
  offeredGoalChoice,
} from "@/components/ledger-transactions/GoalPickerField";
import type { CalendarDay } from "@/lib/calendar-day";
import { calendarDayMonth } from "@/lib/dates";
import {
  type SpendLedger,
  spendNeedsNote,
  type SpendOutcome,
  spendOutcome,
} from "@/lib/ledgers/spend-outcome";

/** What an edited expense is checked against, without the expense itself. */
export interface EditSpendContext {
  /** The ledger, without the expense; leave it out while it isn't read whole. */
  ledgerSpend?: SpendLedger;
  /**
   * What each budget has available in `month` (`YYYY-MM`, the current one)
   * without the expense, keyed by its id.
   */
  budgetAvailable?: { amounts: Record<string, number>; month: string };
}

interface EditSpendInput extends EditSpendContext {
  /** The budgets the dialog offers. */
  budgets: GoalPickerOption[];
  /** The budget picked, "" for none. */
  budgetId: string;
  /** The amount as typed. */
  amount: string;
  date: CalendarDay;
  initialAmount: number;
  initialBudgetId: string;
  initialDate: CalendarDay;
}

export interface EditSpend {
  outcome: SpendOutcome;
  /** The Budget `outcome.budgetOver` is about. */
  budgetName?: string;
}

/**
 * What an edited expense does past what the Ledger and its Budget hold
 * (#1250), as New Expense says it (#1217): its new amount, date and Budget
 * counted in place of the old. Undefined when there is nothing to say, and
 * for an expense left as it was, which the user has already seen the result
 * of.
 */
export function editSpendOf({
  budgets,
  budgetId,
  amount,
  date,
  initialAmount,
  initialBudgetId,
  initialDate,
  ledgerSpend,
  budgetAvailable,
}: EditSpendInput): EditSpend | undefined {
  const offered = goalPickerOptionsOf(budgets, ["budget"]);
  // A budget deleted while the dialog was open shows as None.
  const pickedBudgetId = offeredGoalChoice(offered, budgetId);
  const unchanged =
    parseFloat(amount) === initialAmount &&
    date === initialDate &&
    pickedBudgetId === offeredGoalChoice(offered, initialBudgetId);
  const pickedBudget = budgets.find((budget) => budget.id === pickedBudgetId);
  // Only a spend in the month the budget figures are for is checked
  // against them.
  const outcome = spendOutcome({
    amount: parseFloat(amount),
    budgetAvailable:
      pickedBudget === undefined ||
      calendarDayMonth(date) !== budgetAvailable?.month
        ? undefined
        : budgetAvailable.amounts[pickedBudget.id],
    date,
    ledger: ledgerSpend,
  });
  return unchanged || !spendNeedsNote(outcome)
    ? undefined
    : { budgetName: pickedBudget?.name, outcome };
}
