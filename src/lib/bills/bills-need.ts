/**
 * What a Ledger's Bills need from the deposits of this month and the next
 * (#1354), from the same projection the replay collects by
 * (`cadenceAllowance`).
 */
import type { BillRowFacts } from "@/lib/bills/bill-row";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { projectFunding } from "@/lib/schedule";

/** What Bills need from one month's deposits. */
export interface MonthNeed {
  amount: number;
  /** The month (`YYYY-MM`) whose deposits it comes from. */
  month: string;
}

/**
 * What the Bills among `budgets` with row facts need from the deposits of
 * `month`, and of the month after once this one's are in. Each adds its
 * allowance: what its payments need beyond what it held when the month
 * began. So a deposit during a month changes neither figure, and a Bill
 * earlier months covered adds nothing. Undefined without a Bill.
 */
export function billsNeed(
  budgets: readonly FundedBudget[],
  facts: ReadonlyMap<string, BillRowFacts>,
  month: string,
): readonly MonthNeed[] | undefined {
  const projections = budgets.flatMap(({ cadence, id, periodAmount }) => {
    const projectedFrom = facts.get(id)?.projectedFromAmount;
    return cadence === undefined ||
      periodAmount === undefined ||
      projectedFrom === undefined
      ? []
      : [
          projectFunding(
            cadence,
            dollarsToWholeCents(periodAmount),
            dollarsToWholeCents(projectedFrom),
            month,
            2,
          ),
        ];
  });
  return projections[0]?.map((row, index) => ({
    amount:
      projections.reduce(
        (sum, rows) => sum + (rows[index]?.allowanceCents ?? 0),
        0,
      ) / 100,
    month: row.month,
  }));
}
