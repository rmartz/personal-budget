import { get, getDatabase, push, ref, runTransaction } from "firebase/database";

import { assertBudgetRepeats } from "@/lib/budgets/budget-repeat";
import { todayCalendarDay } from "@/lib/calendar-day";
import { formatIsoTimestamp } from "@/lib/dates";
import { getClientApp } from "@/lib/firebase/client";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
  type FirebaseBudgetLedgerSavingsGoal,
  firebaseToBudgetLedgerSavingsGoal,
  isBudget,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { withGoalDeleted } from "@/lib/goal-delete";
import {
  type LedgerGoalsChange,
  rewriteLedgerGoals,
  type StoredLedgerGoals,
} from "@/lib/goal-ledger-rewrite";
import { firstOpenPriority, nextOpenPriority } from "@/lib/goal-move";
import { reorderedPriorities } from "@/lib/goal-reorder";
import { writeSavedBillPayments } from "@/services/due-bills";

function db() {
  return getDatabase(getClientApp());
}

function savingsGoalsRef(uid: string, ledgerId: string) {
  return ref(db(), `users/${uid}/budgetLedgerSavingsGoals/${ledgerId}`);
}

export async function getSavingsGoals(
  uid: string,
  ledgerId: string,
): Promise<BudgetLedgerSavingsGoal[]> {
  const snapshot = await get(savingsGoalsRef(uid, ledgerId));
  if (!snapshot.exists()) {
    return [];
  }
  return parseCollection(
    `budgetLedgerSavingsGoals/${ledgerId}`,
    snapshot.val(),
    (id, entry) => firebaseToBudgetLedgerSavingsGoal(id, ledgerId, entry),
  );
}

/**
 * Creates the goal New goal describes, in the ledger it was opened from or
 * picked (#1115). "Already saved" (#849) is kept only when above 0.
 */
export async function createNewGoal(
  uid: string,
  ledgerId: string,
  name: string,
  targetAmount: number,
  openingAmount?: number,
): Promise<void> {
  await createSavingsGoal(uid, ledgerId, {
    name,
    targetAmount,
    purchases: [],
    ...(openingAmount !== undefined && openingAmount > 0
      ? { openingAmount }
      : {}),
  });
}

/**
 * Creates a goal that takes funding from today on (see `isGoalOpenOn`), last
 * among its ledger's open goals unless `position` puts it first. Its
 * priority is worked out from the goals stored, in the same transaction
 * that adds it, never from a copy that may not have loaded yet.
 */
export async function createSavingsGoal(
  uid: string,
  ledgerId: string,
  data: Omit<
    BudgetLedgerSavingsGoal,
    | "closedPeriods"
    | "createdAt"
    | "createdAtTime"
    | "id"
    | "ledgerId"
    | "priority"
  >,
  {
    position = "last",
  }: {
    /**
     * Where it goes among the ledger's open records: after them, or ahead
     * of them (a new Bill, #1291). Set in the same write as the record.
     */
    position?: "first" | "last";
  } = {},
): Promise<BudgetLedgerSavingsGoal> {
  assertBudgetRepeats(undefined, data);
  const goalsRef = savingsGoalsRef(uid, ledgerId);
  const id = push(goalsRef).key;
  if (!id) {
    throw new Error("Failed to generate savings goal key");
  }
  const created = {
    ...data,
    closedPeriods: [],
    createdAt: todayCalendarDay(),
    // Same-day deposits recorded before it don't fund it (#1039).
    createdAtTime: formatIsoTimestamp(new Date()),
  };
  let goal: BudgetLedgerSavingsGoal | undefined;
  const result = await runTransaction(
    goalsRef,
    (current: Record<string, FirebaseBudgetLedgerSavingsGoal> | null) => {
      // A null is an empty ledger, or nothing cached yet; if goals are
      // stored, Firebase retries with them.
      const stored = current ?? {};
      const priority =
        position === "first"
          ? firstOpenPriority(stored)
          : nextOpenPriority(stored);
      goal = { ...created, id, ledgerId, priority };
      return { ...stored, [id]: budgetLedgerSavingsGoalToFirebase(goal) };
    },
    // Not applied locally: a first pass on an empty cache would briefly show
    // the ledger with only the new goal.
    { applyLocally: false },
  );
  if (!result.committed || goal === undefined) {
    throw new Error("Failed to save savings goal");
  }
  await writeSavedBillPayments(goal);
  return goal;
}

/**
 * Changes a goal's name, target or priority. A new target or priority applies
 * from today on (see `changeLedgerGoals`). Refused for a goal deleted or moved
 * away meanwhile: a deleted goal is kept, hidden, for its ledger's history,
 * and takes no edits once deleted.
 */
export async function updateSavingsGoal(
  uid: string,
  ledgerId: string,
  id: string,
  data: Partial<
    Pick<
      BudgetLedgerSavingsGoal,
      "monthlyAmount" | "name" | "priority" | "targetAmount"
    >
  >,
): Promise<void> {
  const saved = await changeLedgerGoals(uid, ledgerId, (goals) =>
    goals.some((goal) => goal.id === id)
      ? goals.map((goal) => (goal.id === id ? { ...goal, ...data } : goal))
      : undefined,
  );
  if (!saved) throw new Error(`Savings goal ${id} no longer exists`);
}

/**
 * Moves a goal or budget to where `order` puts it among its own kind, the
 * ledger's open budgets or its open goals (#1064), in one transaction from
 * today on (see `changeLedgerGoals`), so a reorder never half-saves.
 * `order` is that group's ids as the user left them. Only the priorities in
 * that group change (`reorderedPriorities`). Refused, writing nothing, when
 * the goal is missing, closed or deleted, or when the group's stored order
 * no longer matches `order` (another tab or device changed it, #915).
 */
export async function moveSavingsGoal(
  uid: string,
  ledgerId: string,
  goalId: string,
  order: readonly string[],
): Promise<void> {
  const saved = await changeLedgerGoals(uid, ledgerId, (goals) => {
    const goal = goals.find((g) => g.id === goalId && isGoalOpen(g));
    if (goal === undefined) return undefined;
    // A goal closed meanwhile no longer holds a priority among the open ones.
    const group = goals.filter(
      (g) => isGoalOpen(g) && isBudget(g) === isBudget(goal),
    );
    const priorities = reorderedPriorities(group, goalId, order);
    if (priorities === undefined) return undefined;
    return goals.map((g) => {
      const priority = priorities.get(g.id);
      return priority === undefined ? g : { ...g, priority };
    });
  });
  if (!saved) throw new Error(`Savings goal ${goalId} can't be moved`);
}

/**
 * Rewrites a ledger's goals in one transaction (`rewriteLedgerGoals`):
 * `change` gets every goal of the ledger that is not deleted, as stored, and
 * returns them all as they should be, or `undefined` to leave them
 * untouched. A changed target or priority applies from today on. Deleted
 * goals and stored goals the app cannot read are left as they are, and never
 * given to `change`; an unreadable `removedId` is removed, and a deleted one
 * declines.
 *
 * @returns Whether a change was saved: false when `change` declined, when
 *   `removedId` was already deleted, or when the ledger has no goals.
 */
export async function changeLedgerGoals(
  uid: string,
  ledgerId: string,
  change: LedgerGoalsChange,
  removedId?: string,
): Promise<boolean> {
  // Whether the pass that committed rewrote the goals. One that found
  // nothing stored commits only to hand the null back; one that rewrote
  // them to nothing, removing the last, leaves no snapshot.
  const committedPass = { rewrote: false };
  const result = await runTransaction(
    savingsGoalsRef(uid, ledgerId),
    (current: StoredLedgerGoals | null) => {
      committedPass.rewrote = current !== null;
      // A null may only mean nothing is cached yet: writing it back makes
      // Firebase retry with the stored goals.
      return current === null
        ? current
        : rewriteLedgerGoals(
            current,
            ledgerId,
            change,
            todayCalendarDay(),
            removedId,
          );
    },
  );
  return (
    result.committed && (committedPass.rewrote || result.snapshot.exists())
  );
}

/**
 * Deletes a goal, and closes up the priorities of the ledger's open goals
 * (`withGoalDeleted`). The goal is kept, hidden, as of today: its unspent
 * funding is shared among the ledger's other records from today on and its
 * purchases stay its own. Funding before today is untouched. A stored goal the app can't read
 * is removed outright.
 * Refused for a goal deleted already, so its deletion keeps its day.
 */
export async function deleteSavingsGoalAndReorder(
  uid: string,
  ledgerId: string,
  id: string,
): Promise<void> {
  const today = todayCalendarDay();
  const saved = await changeLedgerGoals(
    uid,
    ledgerId,
    (goals) => withGoalDeleted(goals, id, today),
    id,
  );
  if (!saved) throw new Error(`Savings goal ${id} no longer exists`);
}
