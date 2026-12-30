/**
 * How much a ledger's Bills and Budgets need from each month's deposits
 * (#1354), summed from what the replay found each needs
 * (`neededFromDeposits`).
 */
import { shiftIsoMonth } from "@/lib/dates";
import {
  type BudgetNeed,
  type FundedBudget,
  isBill,
} from "@/lib/firebase/schema/savings-goals";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** What a group of budgets needs from one month's deposits. */
export interface MonthNeed {
  amount: number;
  /** The month (`YYYY-MM`) of the deposits. */
  month: string;
}

/** What a group needs from this month's deposits, and from the next's. */
export interface GroupNeed {
  nextMonth: MonthNeed;
  thisMonth: MonthNeed;
}

/** Each is undefined when no open record of its kind has a monthly need. */
export interface DepositsNeeded {
  bills: GroupNeed | undefined;
  budgets: GroupNeed | undefined;
}

function groupNeed(
  records: readonly FundedBudget[],
  month: string,
): GroupNeed | undefined {
  const needs = records.flatMap(({ needed }) =>
    needed === undefined ? [] : [needed],
  );
  if (needs.length === 0) return undefined;
  const total = (key: keyof BudgetNeed) =>
    needs.reduce((sum, need) => sum + dollarsToWholeCents(need[key]), 0) / 100;
  return {
    nextMonth: { amount: total("nextMonth"), month: shiftIsoMonth(month, 1) },
    thisMonth: { amount: total("thisMonth"), month },
  };
}

/**
 * What the Bills among `records`, and the other budgets, need from the
 * deposits of `month`, the month their funding was replayed through, and of
 * the month after. Goals never count: they share what is left.
 */
export function depositsNeeded(
  records: readonly FundedBudget[],
  month: string,
): DepositsNeeded {
  return {
    bills: groupNeed(records.filter(isBill), month),
    budgets: groupNeed(
      records.filter((record) => !isBill(record)),
      month,
    ),
  };
}
