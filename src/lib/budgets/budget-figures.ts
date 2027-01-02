import {
  type BudgetFigures,
  collectingCentsAfter,
  collectingCentsFor,
  wholePercent,
} from "@/lib/budgets/budget-figure-parts";
import { periodBudgetFigures } from "@/lib/budgets/period-budget-figures";
import type { CalendarDay } from "@/lib/calendar-day";
import { calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

export type { BudgetFigures } from "@/lib/budgets/budget-figure-parts";

/**
 * What each budget has spent, keyed by its id: the ledger expenses that name
 * it, only those dated in `month` (`YYYY-MM`) if given. A budget's spending
 * is never copied into its record's `purchases`, so the expenses are the
 * only record of it.
 */
export function budgetSpentAmounts(
  transactions: readonly Pick<
    BudgetLedgerTransaction,
    "amount" | "date" | "goalId" | "transferId" | "type"
  >[],
  month?: string,
): Record<string, number> {
  const cents: Record<string, number> = {};
  for (const tx of transactions) {
    if (month !== undefined && calendarDayMonth(tx.date) !== month) continue;
    const link = goalLinkOf(tx);
    if (link?.kind !== "purchase") continue;
    cents[link.goalId] =
      (cents[link.goalId] ?? 0) + dollarsToWholeCents(tx.amount);
  }
  return Object.fromEntries(
    Object.entries(cents).map(([id, total]) => [id, total / 100]),
  );
}

/**
 * A budget's figures in `month` (`YYYY-MM`, the current month), from its
 * replayed funding, everything it has spent, and what it spent in `month`.
 */
export function computeBudgetFigures(
  budget: Pick<
    FundedBudget,
    "collected" | "fundedAmount" | "monthlyAmount" | "period" | "targetAmount"
  >,
  spentAmount: number,
  month: string,
  spentThisMonth: number,
): BudgetFigures {
  if (budget.period !== undefined)
    return periodBudgetFigures(budget, budget.period, spentAmount, month);
  // A budget with no cap (#1082) never fills: it measures against its
  // monthly amount.
  const capCents =
    budget.targetAmount === undefined
      ? Infinity
      : dollarsToWholeCents(budget.targetAmount);
  const heldCents =
    dollarsToWholeCents(budget.fundedAmount) - dollarsToWholeCents(spentAmount);
  // What it collected for a later month isn't spendable yet; what it
  // collected for this one, catching up a short month (#1156), is.
  const collectingCents = collectingCentsFor(budget, shiftIsoMonth(month, 1));
  // What a lower amount left for months after the next (#1376).
  const keptCents = collectingCentsAfter(budget, month) - collectingCents;
  const availableCents = heldCents - collectingCents - keptCents;
  const spentAheadCents = Math.max(0, -availableCents);
  // This month's allowance, less this month's spending, is spent first; the
  // rest of what it can spend is carried over.
  const allowanceCents = (budget.collected ?? [])
    .filter((collection) => collection.month === month)
    .reduce(
      (sum, collection) => sum + dollarsToWholeCents(collection.amount),
      0,
    );
  const allowanceLeftCents = Math.min(
    Math.max(0, availableCents),
    Math.max(0, allowanceCents - dollarsToWholeCents(spentThisMonth)),
  );
  const carriedOverCents = Math.max(0, availableCents - allowanceLeftCents);
  // What it had before this month's money and spending (#1451), from the
  // signed amount, so spending past everything doesn't change it. This relies
  // on no deposit being earmarked for a budget: that money is in no month's
  // collections, so it would count as carried in.
  const carriedInCents = Math.max(
    0,
    availableCents + dollarsToWholeCents(spentThisMonth) - allowanceCents,
  );
  // Its carryover cap doesn't bound what it collects for a month: a budget
  // with a monthly amount measures against that.
  const againstCap = budget.monthlyAmount === undefined;
  const monthlyCents = dollarsToWholeCents(budget.monthlyAmount ?? 0);
  const fundedPercent = againstCap
    ? wholePercent(heldCents, capCents)
    : wholePercent(collectingCents, monthlyCents);
  return {
    spentAmount,
    availableAmount: availableCents / 100,
    carriedInAmount: carriedInCents / 100,
    carriedOverLeftAmount: carriedOverCents / 100,
    collectingAmount: collectingCents / 100,
    keptAmount: keptCents / 100,
    spentAheadAmount: spentAheadCents / 100,
    nextMonthAmount: (collectingCents - spentAheadCents) / 100,
    fundedPercent,
    // Rounded up, so a little spending ahead still shows.
    spentAheadPercent:
      againstCap || monthlyCents <= 0
        ? 0
        : Math.min(
            fundedPercent,
            Math.ceil((spentAheadCents * 100) / monthlyCents),
          ),
  };
}

/**
 * Whether an expense on `date` can be spending from the budget: only on or
 * after the day it was created. Spending dated earlier would replay before
 * the budget took any funding, so it would start out owing.
 */
export function canSpendFromBudgetOn(
  budget: { createdAt?: CalendarDay },
  date: CalendarDay,
): boolean {
  return budget.createdAt === undefined || date >= budget.createdAt;
}

/**
 * What each budget can spend in `month` (`YYYY-MM`, the current month), or in
 * its current period with a cadence, keyed by its id: its `availableAmount`,
 * as its row shows it, from the ledger's posted transactions.
 */
export function budgetAvailableAmounts(
  budgets: readonly (Pick<
    FundedBudget,
    "collected" | "fundedAmount" | "monthlyAmount" | "period" | "targetAmount"
  > & { id: string })[],
  transactions: Parameters<typeof budgetSpentAmounts>[0],
  month: string,
): Record<string, number> {
  const spent = budgetSpentAmounts(transactions);
  const spentThisMonth = budgetSpentAmounts(transactions, month);
  return Object.fromEntries(
    budgets.map((budget) => [
      budget.id,
      computeBudgetFigures(
        budget,
        spent[budget.id] ?? 0,
        month,
        spentThisMonth[budget.id] ?? 0,
      ).availableAmount,
    ]),
  );
}
