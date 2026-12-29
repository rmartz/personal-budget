import {
  type GoalPickerOption,
  goalPickerOptionsOf,
  offeredGoalChoice,
} from "@/components/ledger-transactions/GoalPickerField";
import { budgetAvailableAmounts } from "@/lib/budgets/budget-figures";
import type { CalendarDay } from "@/lib/calendar-day";
import { calendarDayMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  splitBudgets,
} from "@/lib/firebase/schema/savings-goals";
import { withGoalFunding } from "@/lib/funded-savings-goals";
import type { LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import {
  type SpendLedger,
  type SpendOutcome,
  spendOutcome,
} from "@/lib/ledgers/spend-outcome";

/** What New Expense and the edit form check a spend against (#1217, #1250). */
export interface ExpenseSpendContext {
  /**
   * The ledger, so the form says what a spend does past its cash before it
   * is saved. Leave it out while it isn't read whole.
   */
  ledgerSpend?: SpendLedger;
  /**
   * What each budget has available in `month` (`YYYY-MM`, the current one),
   * keyed by its id, so the form says when a spend in that month takes one
   * over.
   */
  budgetAvailable?: { amounts: Record<string, number>; month: string };
}

export interface ExpenseSpendContextInput {
  /** The budgets an expense can be spent from. */
  budgets: Parameters<typeof budgetAvailableAmounts>[0];
  /** The ledger's caps; undefined while it isn't read whole. */
  ledger?: LedgerCashCaps;
  /** The ledger's posted transactions, as its budgets' figures count them. */
  posted: BudgetLedgerTransaction[];
  /** Its transactions dated later, which count from their dates. */
  scheduled: BudgetLedgerTransaction[];
  /** The day transactions have posted by: its month is the current one. */
  postedThrough: CalendarDay;
}

/**
 * What the New Expense form checks a spend against (#1217): the ledger, to
 * replay with the spend in it, and each budget's available amount this
 * month, as the ledger page shows it.
 */
export function expenseSpendContext({
  budgets,
  ledger,
  posted,
  scheduled,
  postedThrough,
}: ExpenseSpendContextInput): ExpenseSpendContext {
  const month = calendarDayMonth(postedThrough);
  return {
    budgetAvailable: {
      amounts: budgetAvailableAmounts(budgets, posted, month),
      month,
    },
    ledgerSpend:
      ledger === undefined
        ? undefined
        : { ledger, posted, postedThrough, scheduled },
  };
}

export interface EditedExpenseSpendContextInput extends Omit<
  ExpenseSpendContextInput,
  "budgets"
> {
  /** The ledger's goals and budgets as stored, for a replay without it. */
  records: BudgetLedgerSavingsGoal[];
  /** The expense being edited. */
  expense: BudgetLedgerTransaction;
}

/**
 * What the edit form checks an expense against (#1250): the same, without
 * the expense, so its new amount, date and Budget count in its place. Its
 * budgets are funded again without it, since what refills a budget depends
 * on what was spent from it. The ledger keeps the expense apart, as
 * `edited`: cash is compared with what it was with it (#1298).
 */
export function editedExpenseSpendContext({
  records,
  expense,
  posted,
  scheduled,
  postedThrough,
  ledger,
}: EditedExpenseSpendContextInput): ExpenseSpendContext {
  const kept = (tx: BudgetLedgerTransaction) => tx.id !== expense.id;
  const others = posted.filter(kept);
  const context = expenseSpendContext({
    budgets: splitBudgets(withGoalFunding(records, others, postedThrough))
      .budgets,
    ledger,
    posted: others,
    postedThrough,
    scheduled: scheduled.filter(kept),
  });
  const { ledgerSpend } = context;
  return {
    ...context,
    ledgerSpend:
      ledgerSpend === undefined
        ? undefined
        : {
            ...ledgerSpend,
            edited: {
              budget: records.find((record) => record.id === expense.goalId),
              expense,
            },
          },
  };
}

export interface ExpenseSpendInput extends ExpenseSpendContext {
  /** The budgets the form offers. */
  budgets: GoalPickerOption[];
  /** The budget picked, "" for none. */
  budgetId: string;
  /** The amount as typed. */
  amount: string;
  date: CalendarDay;
}

export interface ExpenseSpend {
  outcome: SpendOutcome;
  /** The budget it is spent from, "" for none. */
  pickedBudgetId: string;
  /** The Budget `outcome.budgetOver` is about. */
  budgetName?: string;
}

/**
 * What a spend does past what the Ledger and its Budget hold, as both
 * expense forms say it. A budget deleted while the form was open counts as
 * None, and only a spend in the month the budget figures are for is checked
 * against them.
 */
export function expenseSpendOf({
  budgets,
  budgetId,
  amount,
  date,
  ledgerSpend,
  budgetAvailable,
}: ExpenseSpendInput): ExpenseSpend {
  const pickedBudgetId = offeredGoalChoice(
    goalPickerOptionsOf(budgets, ["budget"]),
    budgetId,
  );
  const pickedBudget = budgets.find((budget) => budget.id === pickedBudgetId);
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
  return { budgetName: pickedBudget?.name, outcome, pickedBudgetId };
}
