import type { CalendarDay } from "@/lib/calendar-day";
import { readOrReport } from "@/lib/firebase/read-or-report";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
  isBudget,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import {
  isRecordStillNew,
  isStillNewIn,
  type LedgerRead,
} from "@/lib/goal-delete";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import { rewriteLedgerGoals } from "@/lib/goal-ledger-rewrite";
import type { StoredGoalsByLedger } from "@/lib/goal-move";
import type { StoredUserData } from "@/lib/user-data";

// Far more than any ledger holds, so the probe takes all the free money.
const PROBE_AMOUNT = 1_000_000_000;

/**
 * What the ledger had free at the moment goal `goalId` was created, in
 * dollars, leaving out its own "Already saved" (#849): an amount above it
 * takes the free money below zero, which the dialog warns of. Worked out by
 * the replay (`fixedOpenings`) with the goal standing in as a budget that
 * asks for more than any ledger holds, since a budget's opening stops at the
 * free money. `undefined` for a goal that isn't among `goals`.
 */
export function goalOpeningFreeMoney(
  goals: readonly BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
  goalId: string,
): number | undefined {
  if (!goals.some((goal) => goal.id === goalId)) return undefined;
  const probed = goals.map((goal): BudgetLedgerSavingsGoal =>
    goal.id === goalId
      ? {
          ...goal,
          monthlyAmount: PROBE_AMOUNT,
          openingAmount: PROBE_AMOUNT,
          // Its earlier targets go too, so only the free money stops it.
          priorSettings: undefined,
          refills: true as const,
          targetAmount: PROBE_AMOUNT,
        }
      : goal,
  );
  return computeLedgerGoalFunding(probed, transactions).opened[goalId] ?? 0;
}

/** A goal's edit with its "Already saved" (#849); $0 removes it. */
export interface GoalOpeningEdit {
  name: string;
  openingAmount: number;
  targetAmount: number;
}

/**
 * Whether goal `goal`'s "Already saved" (#849) can still change: an open
 * goal, not a budget, still new by the test that lets deleting it remove it
 * as if it never existed (`isRecordStillNew`), so no closed month is
 * rewritten and no transaction or move has built on its funding.
 */
export function mayEditGoalOpening(
  read: LedgerRead,
  goal: BudgetLedgerSavingsGoal,
  now: Date,
): boolean {
  return !isBudget(goal) && isGoalOpen(goal) && isStillNewIn(read, goal, now);
}

/**
 * The user's data with goal `id` of ledger `ledgerId` given `edit`: its name
 * and target from `today` on, as any edit (`rewriteLedgerGoals`), and its
 * "Already saved" rewritten as if the goal had been created with it, which
 * the replay opens in full up to its target, even past the free money. `undefined`, writing
 * nothing, when the goal is gone or its opening can no longer change
 * (`mayEditGoalOpening`).
 */
export function editGoalOpeningIn(
  data: StoredUserData,
  ledgerId: string,
  id: string,
  edit: GoalOpeningEdit,
  today: CalendarDay,
  now: Date,
): StoredUserData | undefined {
  const stored = data.budgetLedgerSavingsGoals?.[ledgerId] ?? {};
  const entry = stored[id];
  const record =
    entry === undefined
      ? undefined
      : readOrReport(id, () =>
          firebaseToBudgetLedgerSavingsGoal(id, ledgerId, entry),
        );
  if (
    record === undefined ||
    isBudget(record) ||
    !isGoalOpen(record) ||
    !isRecordStillNew(data, ledgerId, record, now)
  ) {
    return undefined;
  }
  // The replay caps the opening by the target on the day the goal was
  // created, so the new target is written over its whole history first, as
  // if it had been created with it: the edit below then records no earlier
  // target.
  const base = {
    ...stored,
    [id]: {
      ...(entry as object),
      ...budgetLedgerSavingsGoalToFirebase(
        withTargetFromCreation(record, edit.targetAmount),
      ),
    },
  } as typeof stored;
  const goals = rewriteLedgerGoals(
    base,
    ledgerId,
    (current) =>
      current.map((goal) => {
        if (goal.id !== id) return goal;
        const edited: BudgetLedgerSavingsGoal = {
          ...goal,
          name: edit.name,
          openingAmount: edit.openingAmount,
        };
        if (edit.openingAmount <= 0) delete edited.openingAmount;
        return edited;
      }),
    today,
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

/** `goal` as if its target had been `targetAmount` since it was created. */
function withTargetFromCreation(
  goal: BudgetLedgerSavingsGoal,
  targetAmount: number,
): BudgetLedgerSavingsGoal {
  return {
    ...goal,
    targetAmount,
    ...(goal.priorSettings !== undefined
      ? {
          priorSettings: Object.fromEntries(
            Object.entries(goal.priorSettings).map(([day, settings]) => [
              day,
              { ...settings, targetAmount },
            ]),
          ),
        }
      : {}),
  };
}
