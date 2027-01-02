/**
 * The monthly target of a ledger's Bills, and of its other budgets (#1354):
 * what each month sets out to collect for them, whatever it has collected.
 */
import type { BillRowFacts } from "@/lib/bills/bill-row";
import { shiftIsoMonth } from "@/lib/dates";
import { type FundedBudget, isBill } from "@/lib/firebase/schema/savings-goals";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { projectFunding, steadyMonthlyCents } from "@/lib/schedule";

/** What a group of budgets sets out to collect for one month. */
export interface MonthTarget {
  amount: number;
  /** The month, as `YYYY-MM`. */
  month: string;
}

/** A group's targets for this month and the next. */
export interface GroupTarget {
  nextMonth: MonthTarget;
  thisMonth: MonthTarget;
}

/**
 * The larger of a group's two totals, which its Ledger's page shows. It
 * compares the totals, not each record's own larger month: what one Bill needs
 * this month and another needs next month never fall in the same month.
 */
export function largerTarget({ nextMonth, thisMonth }: GroupTarget): number {
  return Math.max(thisMonth.amount, nextMonth.amount);
}

/** Each is undefined when no record of its kind has a monthly target. */
export interface MonthlyTargets {
  bills: GroupTarget | undefined;
  budgets: GroupTarget | undefined;
}

/** One record's targets in cents, this month's first. */
type TargetCents = readonly [thisMonth: number, nextMonth: number];

/**
 * A Bill's allowances for `month` and the next, projected from what it held
 * when `month` began (`BillRowFacts.projectedFromAmount`): a Bill that
 * earlier months mostly paid for adds only the rest. The replay collects the
 * same (`cadenceAllowance`), except after some lowered amounts (#1358).
 */
function billTarget(
  { cadence, periodAmount }: FundedBudget,
  facts: BillRowFacts | undefined,
  month: string,
): TargetCents | undefined {
  if (
    cadence === undefined ||
    periodAmount === undefined ||
    facts === undefined
  )
    return undefined;
  const [now, ahead] = projectFunding(
    cadence,
    dollarsToWholeCents(periodAmount),
    dollarsToWholeCents(facts.projectedFromAmount),
    month,
    2,
  );
  return [now?.allowanceCents ?? 0, ahead?.allowanceCents ?? 0];
}

/**
 * A budget's monthly amount, or its steady one with a cadence, the same every
 * month whatever it holds. With a cadence, its first month and one that refills
 * a short buffer collect more than this (#1307, #1453). Undefined for one saved
 * with neither.
 */
function budgetTarget({
  cadence,
  monthlyAmount,
  periodAmount,
}: FundedBudget): TargetCents | undefined {
  if (cadence !== undefined && periodAmount !== undefined) {
    const steady = steadyMonthlyCents(
      cadence,
      dollarsToWholeCents(periodAmount),
    );
    return [steady, steady];
  }
  if (monthlyAmount === undefined) return undefined;
  const monthly = dollarsToWholeCents(monthlyAmount);
  return [monthly, monthly];
}

function groupTarget(
  targets: readonly (TargetCents | undefined)[],
  month: string,
): GroupTarget | undefined {
  const known = targets.filter((target) => target !== undefined);
  if (known.length === 0) return undefined;
  const total = (index: 0 | 1) =>
    known.reduce((sum, target) => sum + target[index], 0) / 100;
  return {
    nextMonth: { amount: total(1), month: shiftIsoMonth(month, 1) },
    thisMonth: { amount: total(0), month },
  };
}

/**
 * The targets of the open `records` for `month` and the next: the Bills,
 * with their row facts, apart from the other budgets. Deposits never change
 * them. Goals have none: they share what is left.
 */
export function monthlyTargets(
  records: readonly FundedBudget[],
  facts: ReadonlyMap<string, BillRowFacts>,
  month: string,
): MonthlyTargets {
  return {
    bills: groupTarget(
      records
        .filter(isBill)
        .map((bill) => billTarget(bill, facts.get(bill.id), month)),
      month,
    ),
    budgets: groupTarget(
      records.filter((record) => !isBill(record)).map(budgetTarget),
      month,
    ),
  };
}
