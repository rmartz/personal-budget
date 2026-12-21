import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetCollection } from "@/lib/firebase/schema/savings-goals";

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
   * take it all. Deposits earmarked for a goal are left out, so the deposit
   * rate that projects goal ETAs, which is built from this, ignores them.
   */
  inflows: GoalInflow[];
  /**
   * What each budget collected in the last month it collected anything,
   * keyed by budget id (#759). Collected in one month, it is spendable from
   * the next.
   */
  collected: Record<string, BudgetCollection>;
}
