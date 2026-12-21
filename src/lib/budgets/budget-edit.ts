import { capBelowMonthly } from "@/lib/budgets/budget-opening";
import type { CalendarDay } from "@/lib/calendar-day";
import { readOrReport } from "@/lib/firebase/read-or-report";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
  isBudget,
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

/** The settings a budget still new takes as if it had been created with them. */
interface LoweredSettings {
  monthlyAmount?: number;
  targetAmount?: number;
}

/** `value` lowered to `to`, when both are set. */
function lowered(value: number, to: number | undefined): number {
  return to === undefined ? value : Math.min(value, to);
}

/**
 * The settings of `edit` that lower `budget`'s cap or monthly amount to a
 * positive amount: those a budget still new takes as if it always had them.
 */
function settingsLowered(
  budget: BudgetLedgerSavingsGoal,
  edit: LedgerRecordEdit,
): LoweredSettings {
  const { monthlyAmount, targetAmount } = edit;
  return {
    ...(targetAmount !== undefined &&
    targetAmount > 0 &&
    targetAmount < budget.targetAmount
      ? { targetAmount }
      : {}),
    ...(monthlyAmount !== undefined &&
    monthlyAmount > 0 &&
    budget.monthlyAmount !== undefined &&
    monthlyAmount < budget.monthlyAmount
      ? { monthlyAmount }
      : {}),
  };
}

/**
 * `budget` as if it had been created with the lower settings `to`: no
 * earlier setting and no opening exceeds them (#1068).
 */
function withHistoryRewritten(
  budget: BudgetLedgerSavingsGoal,
  to: LoweredSettings,
): BudgetLedgerSavingsGoal {
  const lower = <T extends LoweredSettings>(settings: T): T => ({
    ...settings,
    ...(settings.targetAmount !== undefined
      ? { targetAmount: lowered(settings.targetAmount, to.targetAmount) }
      : {}),
    // An earlier setting with no monthly amount collected without limit.
    ...(settings.monthlyAmount !== undefined || to.monthlyAmount !== undefined
      ? {
          monthlyAmount: lowered(
            settings.monthlyAmount ?? Infinity,
            to.monthlyAmount,
          ),
        }
      : {}),
  });
  return {
    ...lower(budget),
    ...(budget.openingAmount !== undefined
      ? {
          openingAmount: lowered(
            lowered(budget.openingAmount, to.targetAmount),
            to.monthlyAmount,
          ),
        }
      : {}),
    ...(budget.priorSettings !== undefined
      ? {
          priorSettings: Object.fromEntries(
            Object.entries(budget.priorSettings).map(([day, settings]) => [
              day,
              lower(settings),
            ]),
          ),
        }
      : {}),
  };
}

/**
 * The user's data with record `id` of ledger `ledgerId` edited as of
 * `today`. A change applies from today on (`rewriteLedgerGoals`), except
 * lowering the cap or monthly amount of a budget still new (`removableBudget`,
 * the test that lets deleting it remove it as if it never existed): that
 * rewrites its history, as if it had been created with the lower amount: the
 * opening it no longer takes stays free, and what it no longer collected in
 * earlier months goes where those deposits would have gone, the goals
 * first. `undefined` when the record is gone, or when the edit would leave a
 * budget's cap below its monthly amount.
 */
export function editLedgerRecordIn(
  data: StoredUserData,
  ledgerId: string,
  id: string,
  edit: LedgerRecordEdit,
  today: CalendarDay,
  now: Date,
): StoredUserData | undefined {
  const stored = data.budgetLedgerSavingsGoals?.[ledgerId] ?? {};
  // Gone, perhaps removed outright meanwhile: nothing to edit or report.
  if (stored[id] === undefined) return undefined;
  const record = readOrReport(id, () =>
    firebaseToBudgetLedgerSavingsGoal(id, ledgerId, stored[id]),
  );
  if (record === undefined || isGoalDeleted(record)) return undefined;
  // A budget's cap is never below its monthly amount.
  if (isBudget(record) && capBelowMonthly({ ...record, ...edit })) {
    return undefined;
  }
  const lower = settingsLowered(record, edit);
  // Written first, so the edit below finds them already lowered and records
  // no earlier setting for them.
  const base =
    Object.keys(lower).length > 0 &&
    removableBudget(data, ledgerId, record, now)
      ? {
          ...stored,
          [id]: {
            ...(stored[id] as object),
            ...budgetLedgerSavingsGoalToFirebase(
              withHistoryRewritten(record, lower),
            ),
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
