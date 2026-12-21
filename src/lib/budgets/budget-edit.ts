import type { CalendarDay } from "@/lib/calendar-day";
import { readOrReport } from "@/lib/firebase/read-or-report";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
  isGoalDeleted,
} from "@/lib/firebase/schema/savings-goals";
import { removableBudget } from "@/lib/goal-delete";
import { rewriteLedgerGoals } from "@/lib/goal-ledger-rewrite";
import type { StoredGoalsByLedger } from "@/lib/goal-move";
import type { StoredUserData } from "@/lib/user-data";

/** What editing a ledger's goal or budget may change. */
export type LedgerRecordEdit = Partial<
  Pick<
    BudgetLedgerSavingsGoal,
    "monthlyAmount" | "name" | "priority" | "targetAmount"
  >
>;

/**
 * `budget` as if it had been created with the lower cap `cap`: no earlier
 * setting and no opening exceeds it (#1068).
 */
function withCapRewritten(
  budget: BudgetLedgerSavingsGoal,
  cap: number,
): BudgetLedgerSavingsGoal {
  return {
    ...budget,
    targetAmount: cap,
    ...(budget.openingAmount !== undefined
      ? { openingAmount: Math.min(budget.openingAmount, cap) }
      : {}),
    ...(budget.priorSettings !== undefined
      ? {
          priorSettings: Object.fromEntries(
            Object.entries(budget.priorSettings).map(([day, settings]) => [
              day,
              {
                ...settings,
                targetAmount: Math.min(settings.targetAmount, cap),
              },
            ]),
          ),
        }
      : {}),
  };
}

/**
 * The user's data with record `id` of ledger `ledgerId` edited as of
 * `today`. A change applies from today on (`rewriteLedgerGoals`), except
 * lowering the cap of a budget still new (`removableBudget`, the test that
 * lets deleting it remove it as if it never existed): that rewrites its
 * history, as if it had been created with the lower cap, so the excess was
 * never taken and stays free. `undefined` when the record is gone.
 */
export function editLedgerRecordIn(
  data: StoredUserData,
  ledgerId: string,
  id: string,
  edit: LedgerRecordEdit,
  today: CalendarDay,
): StoredUserData | undefined {
  const stored = data.budgetLedgerSavingsGoals?.[ledgerId] ?? {};
  // Gone, perhaps removed outright meanwhile: nothing to edit or report.
  if (stored[id] === undefined) return undefined;
  const record = readOrReport(id, () =>
    firebaseToBudgetLedgerSavingsGoal(id, ledgerId, stored[id]),
  );
  if (record === undefined || isGoalDeleted(record)) return undefined;
  const cap = edit.targetAmount;
  // Written first, so the edit below finds the cap already lowered and
  // records no earlier setting for it.
  const base =
    cap !== undefined &&
    cap > 0 &&
    cap < record.targetAmount &&
    removableBudget(data, ledgerId, record)
      ? {
          ...stored,
          [id]: {
            ...(stored[id] as object),
            ...budgetLedgerSavingsGoalToFirebase(withCapRewritten(record, cap)),
          },
        }
      : stored;
  const goals = rewriteLedgerGoals(
    base,
    ledgerId,
    (current) =>
      current.some((goal) => goal.id === id)
        ? current.map((goal) => (goal.id === id ? { ...goal, ...edit } : goal))
        : undefined,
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
