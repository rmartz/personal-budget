import type { CalendarDay } from "@/lib/calendar-day";
import { calendarDayMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type {
  BudgetPeriodFigures,
  FundedBudget,
} from "@/lib/firebase/schema/savings-goals";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * What a budget shows (#759): what it can spend this month, how much of that
 * it carried over (#1156), and what it is collecting for next month. With a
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
   * The part of what it can spend that it carried over from earlier months,
   * never above its carryover cap (#1156): spending takes this month's
   * allowance first. 0 when it has spent all it can.
   */
  carriedOverAmount: number;
  /**
   * What it has collected for next month, or a later one a deposit was dated
   * ahead into: spendable from that month's 1st. What it collected for this
   * month, catching up (#1156), is spendable now.
   */
  collectingAmount: number;
  /**
   * What it holds for its later periods, if it repeats faster than monthly
   * (#1307): neither left to spend now nor collected for next month. The
   * three add up to all it holds. 0 for a monthly budget.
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
   * measures against its monthly amount.
   */
  fundedPercent: number;
  /**
   * The part of `fundedPercent` this month's spending ahead takes from next
   * month (#1037 UAT), on the same scale, 0 if none. Only against a monthly
   * amount: what it holds against its cap is already net of its spending.
   */
  spentAheadPercent: number;
}

function wholePercent(cents: number, ofCents: number): number {
  if (ofCents <= 0) return 0;
  return Math.max(0, Math.min(100, Math.floor((cents * 100) / ofCents)));
}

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

/** What it has collected for the months after `month`, in cents. */
function collectingCentsAfter(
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

/**
 * The figures of a budget with a cadence (#1307): what its current period
 * has left (`periodFigures`). Spending ahead comes off its next period, so
 * next month still starts with all it collects.
 */
function periodBudgetFigures(
  budget: Pick<FundedBudget, "collected" | "fundedAmount">,
  period: BudgetPeriodFigures,
  spentAmount: number,
  month: string,
): BudgetFigures {
  const collectingCents = collectingCentsAfter(budget, month);
  const targetCents = dollarsToWholeCents(period.nextMonthTarget);
  const heldCents =
    dollarsToWholeCents(budget.fundedAmount) - dollarsToWholeCents(spentAmount);
  const leftCents = Math.max(0, dollarsToWholeCents(period.availableAmount));
  return {
    availableAmount: period.availableAmount,
    carriedOverAmount: period.carriedOverAmount,
    collectingAmount: collectingCents / 100,
    // Next month may need nothing more, once moving its days freed enough.
    fundedPercent:
      targetCents > 0 ? wholePercent(collectingCents, targetCents) : 100,
    keptAmount: Math.max(0, heldCents - collectingCents - leftCents) / 100,
    nextMonthAmount: collectingCents / 100,
    spentAheadAmount: Math.max(0, -period.availableAmount),
    spentAheadPercent: 0,
    spentAmount,
  };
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
  const collectingCents = collectingCentsAfter(budget, month);
  const availableCents = heldCents - collectingCents;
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
    carriedOverAmount: carriedOverCents / 100,
    collectingAmount: collectingCents / 100,
    keptAmount: 0,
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
