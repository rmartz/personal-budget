import type { CollectedCents } from "@/lib/budgets/budget-allowance";
import type { CalendarDay } from "@/lib/calendar-day";
import type {
  BudgetCollection,
  BudgetPeriodFigures,
} from "@/lib/firebase/schema/savings-goals";
import { type GoalBalances, owedCents } from "@/lib/goal-ledger-recipients";

/** What a day's deposits offered the ledger's goals. */
export interface GoalInflow {
  date: CalendarDay;
  amount: number;
}

export interface LedgerGoalFunding {
  /** Each goal's funding (spent or not), keyed by goal id. */
  funded: Record<string, number>;
  /**
   * What each goal still owes for ledger purchases its funding didn't cover,
   * keyed by goal id; a goal that owes nothing is left out.
   */
  owed: Record<string, number>;
  /**
   * The ledger's money that no goal holds: its balance less every goal's
   * unspent funding, where a goal owed for its purchases counts what it owes
   * as negative unspent funding. Negative when plain expenses have eaten into
   * money set aside for goals; later deposits refill it before funding
   * goals, except those earmarked for a goal.
   * A goal purchase never takes it below zero: what it can't cover is owed.
   */
  unassigned: number;
  /**
   * Per day, the part of the day's net deposit that went on to the goals
   * after refilling negative unassigned money, whether or not the goals could
   * take it all. Deposits earmarked for a goal and one-off deposits
   * (`isOneOffDeposit`) are left out, so the deposit rate that projects goal
   * ETAs, which is built from this, ignores them. The ordinary deposits
   * refill negative unassigned money first, so only what they would have
   * offered on their own counts.
   * A deposit held for overspending counts on the day it is let go, so a
   * day can have more than one entry.
   */
  inflows: GoalInflow[];
  /**
   * Per day, what budgets collected of the day's ordinary deposits, deleted
   * budgets included, never of one-off money or an earmark's rest: with
   * `inflows`, what the deposits offered goals and budgets
   * together, which goal ETAs compare against what budgets will take ahead.
   */
  budgetInflows: GoalInflow[];
  /**
   * What each budget collected for each month it collected anything for,
   * oldest first, keyed by budget id (#759): what is for the current month
   * is spendable now, what is for a later one from that month's 1st (#1156).
   */
  collected: Record<string, BudgetCollection[]>;
  /**
   * What each budget held when the month the replay ran through began,
   * before its allowance for it (`monthStartTracker`), keyed by budget
   * id. Below zero for one that owed. Empty for a replay through no month.
   */
  heldAtMonthStart: Record<string, number>;
  /**
   * Each goal's funding history, keyed by goal id: per day, by how much its
   * funding changed, oldest first (`goalFundingHistory`). A goal whose
   * funding never changed is left out.
   */
  history: Record<string, GoalInflow[]>;
  /**
   * What each record created with an opening amount took from the ledger's
   * free money when it was created (#1068), keyed by id; one that took
   * nothing is left out.
   */
  opened: Record<string, number>;
  /**
   * What each budget with a cadence, never a Bill, has left in its current
   * period (#1307), keyed by budget id.
   */
  periods: Record<string, BudgetPeriodFigures>;
}

/**
 * A replay's result in dollars, from each goal's funding and spending, the
 * ledger's unassigned money in cents, the day's inflows, and what each
 * budget collected and each record opened with, in cents, and each goal's
 * funding history.
 */
export function ledgerGoalFundingFrom(
  balances: GoalBalances,
  unassignedCents: number,
  {
    budgetInflows,
    history,
    inflows,
  }: Pick<LedgerGoalFunding, "budgetInflows" | "history" | "inflows">,
  {
    collected,
    heldAtMonthStart,
    opened,
    periods,
  }: {
    collected: CollectedCents;
    heldAtMonthStart: ReadonlyMap<string, number>;
    opened: ReadonlyMap<string, number>;
    periods: Record<string, BudgetPeriodFigures>;
  },
): LedgerGoalFunding {
  return {
    funded: Object.fromEntries(
      [...balances.funded].map(([id, cents]) => [id, cents / 100]),
    ),
    owed: Object.fromEntries(
      [...balances.funded.keys()]
        .map((id) => [id, owedCents(id, balances) / 100] as const)
        .filter(([, amount]) => amount > 0),
    ),
    unassigned: unassignedCents / 100,
    inflows,
    budgetInflows,
    collected: Object.fromEntries(
      [...collected.forMonth].map(([id, months]) => [
        id,
        [...months]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([month, cents]) => ({ amount: cents / 100, month })),
      ]),
    ),
    heldAtMonthStart: Object.fromEntries(
      [...heldAtMonthStart].map(([id, cents]) => [id, cents / 100]),
    ),
    history,
    opened: Object.fromEntries(
      [...opened].map(([id, cents]) => [id, cents / 100]),
    ),
    periods,
  };
}
