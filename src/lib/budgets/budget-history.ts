/**
 * A budget still new, rewritten as if it had been created the way an edit
 * leaves it (#1068, #1307), so an amount typed wrong never took money from
 * the ledger. `editLedgerRecordIn` decides when a budget is still new.
 */
import type { LedgerRecordEdit } from "@/lib/budgets/budget-edit";
import { budgetOpeningCost } from "@/lib/budgets/budget-opening";
import {
  type BudgetAmount,
  cadenceReaching,
} from "@/lib/budgets/budget-repeat";
import type {
  BudgetLedgerSavingsGoal,
  SavingsGoalSettings,
} from "@/lib/firebase/schema/savings-goals";
import { sameCadence } from "@/lib/goal-settings";

/** The settings a budget still new takes as if it had been created with them. */
type LoweredSettings = Pick<
  SavingsGoalSettings,
  "monthlyAmount" | "targetAmount"
>;

/** `value` lowered to `to`, when both are set. */
function lowered(value: number, to: number | undefined): number {
  return to === undefined ? value : Math.min(value, to);
}

/**
 * The settings of `edit` that lower `budget`'s monthly amount to a positive
 * amount, or the cap of one with no amount, to $0 at the least: those a budget
 * still new takes as if it always had them. A carryover cap isn't one: it never
 * takes what the budget has now, so it applies from its next period.
 */
export function settingsLowered(
  budget: BudgetLedgerSavingsGoal,
  edit: LedgerRecordEdit,
): LoweredSettings {
  const { monthlyAmount, targetAmount } = edit;
  return {
    // Setting a cap on a budget with none lowers it from no limit.
    ...(amountOf(budget) === undefined &&
    typeof targetAmount === "number" &&
    targetAmount >= 0 &&
    targetAmount < (budget.targetAmount ?? Infinity)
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
export function withHistoryRewritten(
  budget: BudgetLedgerSavingsGoal,
  to: LoweredSettings,
): BudgetLedgerSavingsGoal {
  const lower = <
    T extends LoweredSettings & Pick<SavingsGoalSettings, "cadence">,
  >(
    settings: T,
  ): T => ({
    ...settings,
    // An earlier setting with no cap had no limit (#1082).
    ...(settings.targetAmount !== undefined || to.targetAmount !== undefined
      ? {
          targetAmount: lowered(
            settings.targetAmount ?? Infinity,
            to.targetAmount,
          ),
        }
      : {}),
    // An earlier setting with no monthly amount collected without limit,
    // unless it repeated faster, by an amount of its own (#1307).
    ...(settings.cadence === undefined &&
    (settings.monthlyAmount !== undefined || to.monthlyAmount !== undefined)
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
          // Its first month's allowance: its carryover cap never limits it.
          openingAmount: lowered(budget.openingAmount, to.monthlyAmount),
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

/** What `budget` may spend and how often, or undefined if it says neither. */
function amountOf({
  cadence,
  monthlyAmount,
  periodAmount,
}: BudgetLedgerSavingsGoal): BudgetAmount | undefined {
  if (cadence !== undefined && periodAmount !== undefined)
    return { cadence, periodAmount };
  return monthlyAmount === undefined ? undefined : { monthlyAmount };
}

/**
 * `budget` as if it had been created with `edited`'s cadence or amount
 * (#1307), when either has a cadence, or `budget` had one before, and
 * `edited` asks for no more to start with than `budget` opened with.
 * Undefined otherwise: a change that asks for more applies from today, as a
 * raised monthly amount does.
 */
export function withRepeatRewritten(
  budget: BudgetLedgerSavingsGoal,
  edited: BudgetLedgerSavingsGoal,
): BudgetLedgerSavingsGoal | undefined {
  const amount = amountOf(edited);
  const { createdAt, openingAmount } = budget;
  if (
    [budget, edited, ...Object.values(budget.priorSettings ?? {})].every(
      (settings) => settings.cadence === undefined,
    ) ||
    (budget.monthlyAmount === edited.monthlyAmount &&
      budget.periodAmount === edited.periodAmount &&
      sameCadence(budget.cadence, edited.cadence)) ||
    amount === undefined ||
    createdAt === undefined ||
    openingAmount === undefined
  )
    return undefined;
  const reaching: BudgetAmount =
    amount.cadence === undefined
      ? amount
      : { ...amount, cadence: cadenceReaching(amount.cadence, createdAt) };
  const asked = budgetOpeningCost(reaching, createdAt);
  if (asked > openingAmount) return undefined;
  const repeating = <T extends SavingsGoalSettings>(settings: T): T => {
    const rest = { ...settings };
    delete rest.cadence;
    delete rest.monthlyAmount;
    delete rest.periodAmount;
    return { ...rest, ...reaching };
  };
  return {
    ...repeating(budget),
    openingAmount: asked,
    ...(budget.priorSettings !== undefined
      ? {
          priorSettings: Object.fromEntries(
            Object.entries(budget.priorSettings).map(([day, settings]) => [
              day,
              repeating(settings),
            ]),
          ),
        }
      : {}),
  };
}
