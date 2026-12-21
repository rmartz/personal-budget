import { budgetOpeningAmount } from "@/lib/budgets/budget-opening";
import { todayCalendarDay } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { changeLedgerGoals, createSavingsGoal } from "@/services/savings-goals";

/** What the user enters for a budget (#759). */
export interface BudgetInput {
  name: string;
  /** Its cap: the most it holds, available and collected together. */
  targetAmount: number;
  /** What it collects from deposits each month, for spending the next. */
  monthlyAmount: number;
}

/**
 * Creates a budget: a record stored with the ledger's goals that refills
 * (`refills`) by collecting up to its monthly amount from each month's
 * deposits, ahead of the goals, last in their shared priority order. It is
 * stored with `kind` "multi", so a client from before budgets reads it as a
 * multi-purchase goal.
 * Like a new goal, it takes funding from today on. It starts funded for its
 * first month from the ledger's free money (#1068): it asks for its monthly
 * amount, at most its cap (`budgetOpeningAmount`), and the replay gives it
 * what the free money covers when it is created (`ledgerOpenings`).
 */
export async function createBudget(
  uid: string,
  ledgerId: string,
  { monthlyAmount, name, targetAmount }: BudgetInput,
): Promise<BudgetLedgerSavingsGoal> {
  return createSavingsGoal(uid, ledgerId, {
    name,
    targetAmount,
    kind: "multi",
    monthlyAmount,
    openingAmount: budgetOpeningAmount({ monthlyAmount, targetAmount }),
    purchases: [],
    refills: true,
  });
}

/**
 * Changes a budget's name, monthly amount and cap, from today on, like any
 * goal's settings (`changeLedgerGoals`). Changed on the day it was created,
 * it asks to open with its new first month (#1068), as it would have had it
 * been created that way: a settings change applies to the whole of its day.
 * Refused for a budget deleted meanwhile.
 */
export async function updateBudget(
  uid: string,
  ledgerId: string,
  id: string,
  input: BudgetInput,
): Promise<void> {
  const today = todayCalendarDay();
  const saved = await changeLedgerGoals(uid, ledgerId, (goals) =>
    goals.some((goal) => goal.id === id)
      ? goals.map((goal) =>
          goal.id !== id
            ? goal
            : {
                ...goal,
                ...input,
                ...(goal.openingAmount !== undefined && goal.createdAt === today
                  ? { openingAmount: budgetOpeningAmount(input) }
                  : {}),
              },
        )
      : undefined,
  );
  if (!saved) throw new Error(`Budget ${id} no longer exists`);
}
