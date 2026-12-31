import { assertBudgetRepeats } from "@/lib/budgets/budget-repeat";
import type { CalendarDay } from "@/lib/calendar-day";
import { readOrReport } from "@/lib/firebase/read-or-report";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
  isGoalDeleted,
} from "@/lib/firebase/schema/savings-goals";
import { withSettingsRecorded } from "@/lib/goal-settings";

/** Every goal of one ledger, as stored: goal id → goal. */
export type StoredLedgerGoals = Record<string, unknown>;

/**
 * Given every goal of a ledger that is not deleted, returns them all as they
 * should be, or `undefined` to leave them.
 */
export type LedgerGoalsChange = (
  goals: BudgetLedgerSavingsGoal[],
) => BudgetLedgerSavingsGoal[] | undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * A Bill's stored `nextDueOn` when it is later than the one `written` would
 * store on the same schedule (#1291): the server moved it on after the copy
 * being written was read, and moving it back would write its payments
 * again. Undefined otherwise, including on a new schedule, which may move
 * it earlier.
 */
function laterNextDueOn(
  stored: Record<string, unknown>,
  written: ReturnType<typeof budgetLedgerSavingsGoalToFirebase>,
): string | undefined {
  const storedBill = stored["bill"];
  const storedNext = isRecord(storedBill) ? storedBill["nextDueOn"] : undefined;
  const storedCadence = isRecord(stored["cadence"]) ? stored["cadence"] : {};
  const sameSchedule =
    written.cadence !== undefined &&
    (["anchorOn", "every", "secondDay", "unit"] as const).every(
      (field) =>
        storedCadence[field] ===
        (written.cadence as Record<string, unknown>)[field],
    );
  return typeof storedNext === "string" &&
    written.bill !== undefined &&
    sameSchedule &&
    storedNext > written.bill.nextDueOn
    ? storedNext
    : undefined;
}

/**
 * A goal as `goal` says, over what was stored for it, so fields this version
 * of the app does not know are kept. The optional fields the app owns are
 * taken from `goal` alone, so clearing one (reopening clears `closedAt`)
 * removes it.
 */
function overStoredGoal(
  stored: unknown,
  goal: BudgetLedgerSavingsGoal,
): Record<string, unknown> {
  const written = budgetLedgerSavingsGoalToFirebase(goal);
  const base: Record<string, unknown> = isRecord(stored) ? { ...stored } : {};
  const nextDueOn = laterNextDueOn(base, written);
  const priorPurchases = isRecord(base["purchases"]) ? base["purchases"] : {};
  delete base["arrivalTransferId"];
  // A Bill turned back into a monthly Budget drops `bill`, `cadence` and
  // `periodAmount` (#1291): kept, a cadence beside a monthly amount would
  // make the record unreadable.
  delete base["bill"];
  delete base["cadence"];
  delete base["closedAt"];
  delete base["closedByPurchase"];
  delete base["closedPeriods"];
  delete base["deletedAt"];
  // Absent on a budget changed to be shown by the month (#1392).
  delete base["longerPeriod"];
  // Absent on a budget changed to a cadence (#1307), which can't have one.
  delete base["monthlyAmount"];
  delete base["movedGoalId"];
  // Cleared when "Already saved" is set to $0 (#849).
  delete base["openingAmount"];
  delete base["periodAmount"];
  delete base["priorSettings"];
  // Absent on a budget whose cap was removed (#1082).
  delete base["targetAmount"];
  // Funding is derived now; drop what older versions stored.
  delete base["fundedAmount"];
  // Read into `closedByPurchase` (#768), which `written` now carries; kept,
  // it would make a goal reopened and later closed by hand read as closed
  // on its latest purchase.
  delete base["kind"];
  delete base["purchases"];
  return {
    ...base,
    ...written,
    ...(nextDueOn !== undefined && written.bill !== undefined
      ? { bill: { ...written.bill, nextDueOn } }
      : {}),
    ...(written.purchases !== undefined
      ? {
          purchases: Object.fromEntries(
            Object.entries(written.purchases).map(([id, purchase]) => [
              id,
              {
                ...(isRecord(priorPurchases[id]) ? priorPurchases[id] : {}),
                ...purchase,
              },
            ]),
          ),
        }
      : {}),
  };
}

/**
 * A ledger's stored goals rewritten by `change`, which gets every goal the
 * app can read that is not deleted, and returns them all as they should be,
 * or `undefined` to leave them untouched. A changed target or priority
 * applies from `today` on: the settings it replaces are kept for the days
 * before (`withSettingsRecorded`). A deleted goal is kept, hidden, for its
 * ledger's history (`isGoalDeleted`), so no change can touch it: it is never
 * given to `change` and is written back as stored, as is a stored goal the
 * app cannot read. `removedId` names a goal being removed: one the app
 * cannot read is removed outright, and one already deleted declines the
 * rewrite. Throws for a cadence a Budget can't have (`assertBudgetRepeats`).
 *
 * @returns The ledger's goals to store, or `undefined` when `change` declined
 *   or `removedId` was already deleted.
 */
export function rewriteLedgerGoals(
  stored: StoredLedgerGoals,
  ledgerId: string,
  change: LedgerGoalsChange,
  today: CalendarDay,
  removedId?: string,
): StoredLedgerGoals | undefined {
  const goals: BudgetLedgerSavingsGoal[] = [];
  const untouched: StoredLedgerGoals = {};
  for (const [goalId, entry] of Object.entries(stored)) {
    const goal = readOrReport(goalId, () =>
      firebaseToBudgetLedgerSavingsGoal(goalId, ledgerId, entry),
    );
    if (goal === undefined) {
      if (goalId !== removedId) untouched[goalId] = entry;
    } else if (!isGoalDeleted(goal)) {
      goals.push(goal);
    } else if (goalId === removedId) {
      return undefined;
    } else {
      untouched[goalId] = entry;
    }
  }
  const next = change(goals);
  if (next === undefined) return undefined;
  const before = new Map(goals.map((goal) => [goal.id, goal]));
  for (const goal of next) assertBudgetRepeats(before.get(goal.id), goal);
  return {
    ...untouched,
    ...Object.fromEntries(
      next.map((goal) => [
        goal.id,
        overStoredGoal(
          stored[goal.id],
          withSettingsRecorded(before.get(goal.id), goal, today),
        ),
      ]),
    ),
  };
}
