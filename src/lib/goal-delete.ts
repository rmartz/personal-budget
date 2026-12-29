import { withoutUpcomingPaymentsOf } from "@/lib/bills/bill-delete";
import { recordsNamedIn } from "@/lib/budgets/budget-removal";
import type { CalendarDay } from "@/lib/calendar-day";
import { calendarDayMonth, hasIsoMonthEndedEverywhere } from "@/lib/dates";
import { latestMoveOut } from "@/lib/earmarks/earmark-lock";
import {
  type BudgetLedgerTransaction,
  firebaseToBudgetLedgerTransaction,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type CollectionRead,
  readCollection,
} from "@/lib/firebase/schema/parse-collection";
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
 * Whether deleting `record` while it is still new removes it outright, as
 * if it never existed: a budget (#1068), or a goal created with money
 * already saved (`openingAmount`, #849), whose opening then stays free.
 */
export function removesOutrightWhenNew(
  record: Pick<BudgetLedgerSavingsGoal, "openingAmount" | "refills">,
): boolean {
  return isBudget(record) || record.openingAmount !== undefined;
}

/**
 * `goals` with goal `id` deleted as of `today`, and the open goals'
 * priorities closed up. The goal is kept, hidden (`deletedAt`), and closes
 * today if it was open. With `removeIfNew`, a record that goes outright when
 * new (`removesOutrightWhenNew`) is removed instead, as if it never existed.
 */
export function withGoalDeleted(
  goals: BudgetLedgerSavingsGoal[],
  id: string,
  today: CalendarDay,
  { removeIfNew = false }: { removeIfNew?: boolean } = {},
): BudgetLedgerSavingsGoal[] {
  const others = goals.filter((goal) => goal.id !== id);
  const deleted = goals
    .filter(
      (goal) =>
        goal.id === id && !(removeIfNew && removesOutrightWhenNew(goal)),
    )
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

/** What a ledger's records read as, for judging whether one is still new. */
export interface LedgerRead {
  /** The month the record was created in has a closed snapshot. */
  createdMonthClosed: boolean;
  records: CollectionRead<BudgetLedgerSavingsGoal>;
  transactions: CollectionRead<BudgetLedgerTransaction>;
}

/**
 * Whether `record` is still new enough that changing it may rewrite its
 * history (`mayRemoveBudget`), judged against its ledger as read. Never when
 * a record can't be read, since it may hide spending or a move, nor once the
 * month it was created in has a closed snapshot: the server closes months by
 * its own clock, whatever this device's clock says. A goal's "Already saved"
 * (#849) can change only while this holds.
 */
export function isStillNewIn(
  read: LedgerRead,
  record: BudgetLedgerSavingsGoal,
  now: Date,
): boolean {
  return (
    !read.createdMonthClosed &&
    !read.transactions.hasUnreadable &&
    !read.records.hasUnreadable &&
    mayRemoveBudget(
      record,
      recordsNamedIn(read.transactions.records),
      latestMoveOut(read.records.records),
      now,
    )
  );
}

/** `isStillNewIn` for a record of ledger `ledgerId`, judged against `data`. */
export function isRecordStillNew(
  data: StoredUserData,
  ledgerId: string,
  record: BudgetLedgerSavingsGoal,
  now: Date,
): boolean {
  const createdMonth =
    record.createdAt === undefined
      ? undefined
      : reconciliationOf(
          data["reconciliations"],
          calendarDayMonth(record.createdAt),
        );
  const read: LedgerRead = {
    createdMonthClosed: createdMonth !== undefined && "closed" in createdMonth,
    transactions: readCollection(
      `budgetLedgerTransactions/${ledgerId}`,
      data.budgetLedgerTransactions?.[ledgerId],
      (id, entry) => firebaseToBudgetLedgerTransaction(id, ledgerId, entry),
    ),
    records: readCollection(
      `budgetLedgerSavingsGoals/${ledgerId}`,
      data.budgetLedgerSavingsGoals?.[ledgerId],
      (id, entry) => firebaseToBudgetLedgerSavingsGoal(id, ledgerId, entry),
    ),
  };
  return isStillNewIn(read, record, now);
}

/** `isRecordStillNew` for a budget: one only. */
export function removableBudget(
  data: StoredUserData,
  ledgerId: string,
  budget: BudgetLedgerSavingsGoal,
  now: Date,
): boolean {
  return isBudget(budget) && isRecordStillNew(data, ledgerId, budget, now);
}

/**
 * The user's data with record `id` of ledger `ledgerId` deleted as of
 * `today` (`withGoalDeleted`): a budget, or a goal with money already
 * saved, that may go as if it never existed (`isRecordStillNew`) is removed
 * outright, any other record is kept,
 * hidden; one the app can't read is removed outright. A Bill's payments
 * still to post go with it (`withoutUpcomingPaymentsOf`). `undefined` when
 * it was deleted already.
 */
export function deleteLedgerRecordIn(
  stored: StoredUserData,
  ledgerId: string,
  id: string,
  today: CalendarDay,
  now: Date,
): StoredUserData | undefined {
  const data = withoutUpcomingPaymentsOf(stored, ledgerId, id, today);
  const goals = rewriteLedgerGoals(
    data.budgetLedgerSavingsGoals?.[ledgerId] ?? {},
    ledgerId,
    (current) => {
      // One the app can't read isn't among `current`: it is removed outright.
      const record = current.find((goal) => goal.id === id);
      return withGoalDeleted(current, id, today, {
        removeIfNew:
          record !== undefined && isRecordStillNew(data, ledgerId, record, now),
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
