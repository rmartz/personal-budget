import {
  settingsLowered,
  withHistoryRewritten,
  withRepeatRewritten,
} from "@/lib/budgets/budget-history";
import { assertBudgetRepeats } from "@/lib/budgets/budget-repeat";
import type { LongerPeriodAmount } from "@/lib/budgets/longer-period";
import type { CalendarDay } from "@/lib/calendar-day";
import { readOrReport } from "@/lib/firebase/read-or-report";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
  isBill,
  isBudget,
  isGoalDeleted,
} from "@/lib/firebase/schema/savings-goals";
import { removableBudget } from "@/lib/goal-delete";
import { rewriteLedgerGoals } from "@/lib/goal-ledger-rewrite";
import type { StoredGoalsByLedger } from "@/lib/goal-move";
import { sameSchedule } from "@/lib/schedule";
import type { StoredUserData } from "@/lib/user-data";

/**
 * What editing a ledger's goal or budget may change. A `targetAmount` of
 * `null` removes a budget's cap (#1082); `undefined` leaves it as it is. A
 * `cadence` replaces a budget's monthly amount, and the reverse (#1307). A
 * `monthlyAmount` replaces its longer period too, with none unless the edit
 * gives one (#1392).
 */
export type LedgerRecordEdit = Partial<
  Pick<
    BudgetLedgerSavingsGoal,
    "cadence" | "monthlyAmount" | "name" | "periodAmount" | "priority"
  >
> &
  (
    | { longerPeriod: LongerPeriodAmount; monthlyAmount: number }
    | { longerPeriod?: undefined }
  ) & { targetAmount?: number | null };

/** `record` with `edit` applied: a `null` cap leaves it with none. */
function withEdit(
  record: BudgetLedgerSavingsGoal,
  {
    cadence,
    longerPeriod,
    monthlyAmount,
    periodAmount,
    targetAmount,
    ...rest
  }: LedgerRecordEdit,
): BudgetLedgerSavingsGoal {
  const edited = {
    ...record,
    ...rest,
    ...(cadence !== undefined ? { cadence } : {}),
    ...(monthlyAmount !== undefined ? { monthlyAmount } : {}),
    ...(periodAmount !== undefined ? { periodAmount } : {}),
    ...(typeof targetAmount === "number" ? { targetAmount } : {}),
  };
  if (targetAmount === null) delete edited.targetAmount;
  if (cadence !== undefined) delete edited.monthlyAmount;
  if (cadence !== undefined || monthlyAmount !== undefined)
    delete edited.longerPeriod;
  if (longerPeriod !== undefined) edited.longerPeriod = longerPeriod;
  if (cadence === undefined && monthlyAmount !== undefined) {
    delete edited.cadence;
    delete edited.periodAmount;
  }
  return edited;
}

/**
 * `edit`, keeping `record`'s own cadence if it asks for the same schedule, or
 * the one it had before today's changes, so changing it and back the same
 * day restarts nothing.
 */
function keepingSchedule(
  record: BudgetLedgerSavingsGoal,
  edit: LedgerRecordEdit,
  today: CalendarDay,
): LedgerRecordEdit {
  const { cadence } = edit;
  if (cadence === undefined) return edit;
  const kept = [record.cadence, record.priorSettings?.[today]?.cadence].find(
    (own) => sameSchedule(own, cadence, today),
  );
  return kept === undefined ? edit : { ...edit, cadence: kept };
}

/** Whether `edit` changes how much a Budget may spend, or how often. */
function changesAmount({
  cadence,
  monthlyAmount,
  periodAmount,
}: LedgerRecordEdit): boolean {
  return (
    cadence !== undefined ||
    monthlyAmount !== undefined ||
    periodAmount !== undefined
  );
}

/** A stored record without its amount and cadence, for new ones to replace. */
function withoutAmount(stored: unknown): object {
  const rest = { ...(stored as Record<string, unknown>) };
  delete rest["cadence"];
  delete rest["longerPeriod"];
  delete rest["monthlyAmount"];
  delete rest["periodAmount"];
  return rest;
}

/**
 * The user's data with record `id` of ledger `ledgerId` edited as of
 * `today`. A change applies from today on (`rewriteLedgerGoals`), except
 * lowering the cap or monthly amount of a budget still new (`removableBudget`,
 * the test that lets deleting it remove it as if it never existed): that
 * rewrites its history, as if it had been created with the lower amount, as
 * does a cadence or period amount that asks for less to start with (#1307): the
 * opening it no longer takes stays free, and what it no longer collected in
 * earlier months goes where those deposits would have gone, the goals
 * first. `undefined` when the record is gone, or when the edit would leave a
 * record with neither a cap nor an amount. Throws a `RangeError` for a cadence
 * a Budget can't repeat on (`assertBudgetRepeats`).
 */
export function editLedgerRecordIn(
  data: StoredUserData,
  ledgerId: string,
  id: string,
  requested: LedgerRecordEdit,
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
  // A Bill's schedule and amount change only with its payments (`editBillIn`).
  if (isBill(record) && changesAmount(requested)) return undefined;
  const edit = keepingSchedule(record, requested, today);
  const edited = withEdit(record, edit);
  // Only a budget can go without a cap (#1082), and then only with a
  // monthly amount, or a cadence's period amount (#1291), to bound it. A
  // budget's carryover cap may be below its monthly amount: it limits only
  // what carries over (#1156). A cadence takes no monthly amount.
  if (
    (edited.targetAmount === undefined &&
      (!isBudget(record) ||
        (edited.monthlyAmount === undefined &&
          edited.periodAmount === undefined))) ||
    (edited.cadence !== undefined && edited.monthlyAmount !== undefined)
  ) {
    return undefined;
  }
  assertBudgetRepeats(record, edited);
  const repeated = withRepeatRewritten(record, edited);
  const lower = settingsLowered(record, edit);
  const isRewritten =
    (repeated !== undefined || Object.keys(lower).length > 0) &&
    removableBudget(data, ledgerId, record, now);
  // Written first, so the edit below finds them already lowered and records
  // no earlier setting for them.
  const base = isRewritten
    ? {
        ...stored,
        [id]: {
          ...withoutAmount(stored[id]),
          ...budgetLedgerSavingsGoalToFirebase(
            withHistoryRewritten(repeated ?? record, lower),
          ),
        },
      }
    : stored;
  // Its rewritten cadence may be anchored earlier, on the same days.
  const applied =
    isRewritten && repeated?.cadence !== undefined
      ? { ...edit, cadence: repeated.cadence }
      : edit;
  const goals = rewriteLedgerGoals(
    base,
    ledgerId,
    (current) =>
      current.some((goal) => goal.id === id)
        ? current.map((goal) =>
            goal.id === id ? withEdit(goal, applied) : goal,
          )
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
