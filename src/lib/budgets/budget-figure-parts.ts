import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * What a budget shows (#759): what it can spend this month, what it
 * carried over (#1156), and what it is collecting for next month. With a
 * cadence (#1307), what it can spend is for its current period.
 */
export interface BudgetFigures {
  /** Everything spent from the budget so far. */
  spentAmount: number;
  /**
   * What it can spend this month: what is left of this month's allowance,
   * and what it carried over. Below zero once it has spent more than that.
   */
  availableAmount: number;
  /**
   * What it brought into this month, or its current period, from earlier ones,
   * which its row shows as carried over (#1451). Spending in the period doesn't
   * lower it and a deposit for the period doesn't raise it; docs/schedule.md
   * has the exceptions. 0 when it brought nothing in, or started behind.
   */
  carriedInAmount: number;
  /**
   * What is left of `carriedInAmount`: spending takes this month's allowance
   * first. Above its carryover cap (#1156) only until a lower cap applies, as
   * its next period begins (#1398). 0 when it has spent all it can.
   */
  carriedOverLeftAmount: number;
  /**
   * What it has collected for next month: spendable from that month's 1st. What it collected for this
   * month, catching up (#1156), is spendable now.
   */
  collectingAmount: number;
  /**
   * What it holds for its later periods (#1307), neither left to spend now nor
   * collected for next month: this month's and the buffer if it repeats faster
   * than monthly, and what a lower amount left for months after the next
   * (#1376). The three add up to all it holds, unless it has spent past what it
   * keeps too.
   */
  keptAmount: number;
  /**
   * What it spent beyond what was available, 0 if none: next month starts
   * at what it collects this month less this, or for one that repeats faster
   * than monthly the next period does (#1307). Neutral, never a warning.
   */
  spentAheadAmount: number;
  /**
   * What next month will actually start with (#1037 UAT): what it is
   * collecting less what it spent ahead. Below zero if it spent ahead more
   * than it collected. One that repeats faster than monthly keeps all it is
   * collecting, since its next period makes up what it spent ahead (#1307).
   */
  nextMonthAmount: number;
  /**
   * How much of next month's amount it has collected, as a whole percentage,
   * 0 to 100 (#1037 UAT): what it collected against its monthly amount (what
   * next month asks for, if it repeats faster than monthly, #1307), or,
   * with none, what it holds against its cap. 100 once it holds its cap,
   * since it can't collect more then. A budget with no cap (#1082) always
   * measures against its monthly amount. 100 when next month needs
   * nothing more, as moving a faster one's days can leave it.
   */
  fundedPercent: number;
  /**
   * The part of `fundedPercent` this month's spending ahead takes from next
   * month (#1037 UAT), on the same scale, 0 if none. Only against a monthly
   * amount: what it holds against its cap is already net of its spending.
   */
  spentAheadPercent: number;
}

/** `cents` as a whole percentage of `ofCents`, 0 to 100. */
export function wholePercent(cents: number, ofCents: number): number {
  if (ofCents <= 0) return 0;
  return Math.max(0, Math.min(100, Math.floor((cents * 100) / ofCents)));
}

/**
 * What is left of what it carried in, in cents: its own money for the month or
 * period is spent first, so this is less only once what is left in all is.
 */
export function carriedOverLeftCents(
  availableCents: number,
  carriedInCents: number,
): number {
  return Math.max(0, Math.min(availableCents, carriedInCents));
}

/** What it has collected for the months after `month`, in cents. */
export function collectingCentsAfter(
  { collected }: Pick<FundedBudget, "collected">,
  month: string,
): number {
  return (collected ?? [])
    .filter((collection) => collection.month > month)
    .reduce(
      (sum, collection) => sum + dollarsToWholeCents(collection.amount),
      0,
    );
}

/** What it has collected for `month` alone, in cents. */
export function collectingCentsFor(
  { collected }: Pick<FundedBudget, "collected">,
  month: string,
): number {
  return dollarsToWholeCents(
    collected?.find((collection) => collection.month === month)?.amount ?? 0,
  );
}
