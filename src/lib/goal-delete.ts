import { recordsNamedIn } from "@/lib/budgets/budget-removal";
import type { CalendarDay } from "@/lib/calendar-day";
import { calendarDayMonth, hasIsoMonthEndedEverywhere } from "@/lib/dates";
import { latestMoveOut } from "@/lib/earmarks/earmark-lock";
import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { readCollection } from "@/lib/firebase/schema/parse-collection";
import {
  type BudgetLedgerSavingsGoal,
  firebaseToBudgetLedgerSavingsGoal,
  isBudget,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { rewriteLedgerGoals } from "@/lib/goal-ledger-rewrite";
import type { StoredGoalsByLedger } from "@/lib/goal-move";
import type { StoredUserData } from "@/lib/user-data";

/**
 * `goals` with goal `id` deleted as of `today`, and the open goals'
 * priorities closed up. The goal is kept, hidden (`deletedAt`), and closes
 * today if it was open. With `removeIfBudget`, a budget is removed outright
 * instead, as if it never existed (#1068).
 */
export function withGoalDeleted(
  goals: BudgetLedgerSavingsGoal[],
  id: string,
  today: CalendarDay,
  { removeIfBudget = false }: { removeIfBudget?: boolean } = {},
): BudgetLedgerSavingsGoal[] {
  const others = goals.filter((goal) => goal.id !== id);
  const deleted = goals
    .filter((goal) => goal.id === id && !(removeIfBudget && isBudget(goal)))
    .map((goal) => ({
      ...goal,
      closedAt: goal.closedAt ?? today,
      deletedAt: today,
    }));
  const open = others
    .filter(isGoalOpen)
    .sort((a, b) => a.priority - b.priority)
    .map((goal, index) => ({ ...goal, priority: index + 1 }));
  return [...others.filter((goal) => !isGoalOpen(goal)), ...deleted, ...open];
}

/**
 * Whether `budget` is still new (#1068), so deleting it may remove it as if
 * it never existed and lowering its cap or monthly amount may rewrite its
 * history: it was created in a month that hasn't closed yet, by the
 * boundary closing months goes by (`hasIsoMonthEndedEverywhere`), so no
 * closed month is ever rewritten; nothing was spent from it, nor earmarked
 * for it (`named`, from `recordsNamedIn`); and no goal has moved out of the
 * ledger since it was created (`movedOutThrough`, from `latestMoveOut`),
 * whose transfer fixed funding that re-sharing its collections would change.
 */
export function mayRemoveBudget(
  budget: Pick<BudgetLedgerSavingsGoal, "createdAt" | "id">,
  named: ReadonlySet<string>,
  movedOutThrough: CalendarDay | undefined,
  now: Date,
): boolean {
  const { createdAt } = budget;
  return (
    createdAt !== undefined &&
    !hasIsoMonthEndedEverywhere(calendarDayMonth(createdAt), now) &&
    !named.has(budget.id) &&
    (movedOutThrough === undefined || movedOutThrough < createdAt)
  );
}

/** What is stored for `month` under the user's reconciliations, if anything. */
function reconciliationOf(
  reconciliations: unknown,
  month: string,
): object | undefined {
  if (typeof reconciliations !== "object" || reconciliations === null) {
    return undefined;
  }
  const stored: unknown = (reconciliations as Record<string, unknown>)[month];
  return typeof stored === "object" && stored !== null ? stored : undefined;
}

/**
 * `mayRemoveBudget` for a stored record, judged against what is stored:
 * whether the budget is still new enough that changing it may rewrite its
 * history. Never when a record can't be read, since it may hide spending or
 * a move, nor once the month it was created in has a closed snapshot.
 */
export function removableBudget(
  data: StoredUserData,
  ledgerId: string,
  budget: BudgetLedgerSavingsGoal,
  now: Date,
): boolean {
  // The server closes months by its own clock: a closed snapshot for the
  // month it was created in rules it out, whatever this device's clock says.
  const reconciliations = data["reconciliations"];
  const createdMonth =
    budget.createdAt === undefined
      ? undefined
      : reconciliationOf(reconciliations, calendarDayMonth(budget.createdAt));
  if (createdMonth !== undefined && "closed" in createdMonth) return false;
  const transactions = readCollection(
    `budgetLedgerTransactions/${ledgerId}`,
    data.budgetLedgerTransactions?.[ledgerId],
    (id, entry) => firebaseToBudgetLedgerTransaction(id, ledgerId, entry),
  );
  const records = readCollection(
    `budgetLedgerSavingsGoals/${ledgerId}`,
    data.budgetLedgerSavingsGoals?.[ledgerId],
    (id, entry) => firebaseToBudgetLedgerSavingsGoal(id, ledgerId, entry),
  );
  return (
    isBudget(budget) &&
    !transactions.hasUnreadable &&
    !records.hasUnreadable &&
    mayRemoveBudget(
      budget,
      recordsNamedIn(transactions.records),
      latestMoveOut(records.records),
      now,
    )
  );
}

/**
 * The user's data with record `id` of ledger `ledgerId` deleted as of
 * `today` (`withGoalDeleted`): a budget that may go as if it never existed
 * (`removableBudget`) is removed outright, any other record is kept,
 * hidden; one the app can't read is removed outright. `undefined` when it
 * was deleted already.
 */
export function deleteLedgerRecordIn(
  data: StoredUserData,
  ledgerId: string,
  id: string,
  today: CalendarDay,
  now: Date,
): StoredUserData | undefined {
  const goals = rewriteLedgerGoals(
    data.budgetLedgerSavingsGoals?.[ledgerId] ?? {},
    ledgerId,
    (current) => {
      // One the app can't read isn't among `current`: it is removed outright.
      const record = current.find((goal) => goal.id === id);
      return withGoalDeleted(current, id, today, {
        removeIfBudget:
          record !== undefined && removableBudget(data, ledgerId, record, now),
      });
    },
    today,
    id,
  );
  if (goals === undefined) return undefined;
  return {
    ...data,
    budgetLedgerSavingsGoals: {
      ...data.budgetLedgerSavingsGoals,
      // Goals the app can't read stay as stored (`rewriteLedgerGoals`).
      [ledgerId]: goals as StoredGoalsByLedger[string],
    },
  };
}
