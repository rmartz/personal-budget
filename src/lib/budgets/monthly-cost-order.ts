import { monthlyCost } from "@/lib/bills/bill-funding";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";

/** A Bill or Budget as ordering needs it. */
export type CostRecord = Pick<
  BudgetLedgerSavingsGoal,
  "cadence" | "monthlyAmount" | "name" | "periodAmount"
>;

/**
 * What a Bill or Budget costs a month on average: a monthly Budget's own
 * amount, or a cadence's smoothed one, whatever a Bill is collecting to catch
 * up. Undefined for a Budget saved with no amount.
 */
function averageMonthlyCost({
  cadence,
  monthlyAmount,
  periodAmount,
}: CostRecord): number | undefined {
  return cadence === undefined || periodAmount === undefined
    ? monthlyAmount
    : monthlyCost(cadence, periodAmount);
}

/**
 * The order the lists of Bills show (#1446): the highest average monthly cost
 * first, then by name. It takes any Budget, one with no amount last. It is for
 * display only: money is shared by stored priority (`fundingTier`).
 */
export function compareMonthlyCost(a: CostRecord, b: CostRecord): number {
  const costA = averageMonthlyCost(a) ?? -1;
  const costB = averageMonthlyCost(b) ?? -1;
  return costB - costA || a.name.localeCompare(b.name);
}
