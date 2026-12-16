import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type {
  BudgetLedgerSavingsGoal,
  FundedSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";
import { isGoalOpenOn, reflowToLedgerGoals } from "@/lib/goal-reflow";
import { goalSettingsOn } from "@/lib/goal-settings";
import { isGoalPurchase } from "@/lib/ledgers/goal-purchase";
import { groupLedgerDays } from "@/lib/reconciliation/ledger-balance";

/** An amount in dollars as a whole number of cents. */
function inCents(amount: number): number {
  return Math.round(amount * 100);
}

/** What a day's deposits offered the ledger's goals. */
export interface GoalInflow {
  date: CalendarDay;
  amount: number;
}

export interface LedgerGoalFunding {
  /** Each goal's funding (spent or not), keyed by goal id. */
  funded: Record<string, number>;
  /**
   * The ledger's money that no goal holds: its balance less every goal's
   * unspent funding. Negative when spending has eaten into money set aside
   * for goals; later deposits refill it before funding goals.
   */
  unassigned: number;
  /**
   * Per day, the part of the day's net deposit that went on to the goals
   * after refilling negative unassigned money, whether or not the goals could
   * take it all. The deposit rate that projects goal ETAs is built from it.
   */
  inflows: GoalInflow[];
}

interface LedgerEventDay {
  date: CalendarDay;
  /** Deposits less expenses other than goal purchases, in cents. */
  netCents: number;
  purchases: { goalId: string; cents: number }[];
  closingGoalIds: string[];
}

function closingDays(goal: BudgetLedgerSavingsGoal): CalendarDay[] {
  return [
    // A goal closed and reopened on the same day never gave up its funding.
    ...goal.closedPeriods
      .filter((period) => period.closedAt < period.reopenedAt)
      .map((period) => period.closedAt),
    ...(goal.closedAt !== undefined ? [goal.closedAt] : []),
  ];
}

/** The ledger's days with transactions or closings, in order. */
function ledgerEventDays(
  goals: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
): LedgerEventDay[] {
  const days = new Map<CalendarDay, LedgerEventDay>();
  const dayOf = (date: CalendarDay) => {
    let day = days.get(date);
    if (day === undefined) {
      day = { date, netCents: 0, purchases: [], closingGoalIds: [] };
      days.set(date, day);
    }
    return day;
  };

  for (const ledgerDay of groupLedgerDays(transactions)) {
    const day = dayOf(ledgerDay.date);
    for (const tx of ledgerDay.transactions) {
      if (isGoalPurchase(tx) && tx.goalId !== undefined) {
        day.purchases.push({ goalId: tx.goalId, cents: inCents(tx.amount) });
      }
    }
    // The ledger's own daily net, with the goal purchases added back: they
    // settle in step 2 instead.
    day.netCents =
      inCents(ledgerDay.net) +
      day.purchases.reduce((sum, purchase) => sum + purchase.cents, 0);
  }
  for (const goal of goals) {
    for (const date of closingDays(goal))
      dayOf(date).closingGoalIds.push(goal.id);
    // A lowered target gives back its excess on the day it changed.
    for (const date of Object.keys(goal.priorSettings ?? {})) dayOf(date);
  }

  return [...days.values()].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  );
}

/**
 * Derives the funding of one ledger's goals by replaying the ledger a
 * calendar day at a time, as its balance is (`groupLedgerDays`). It settles
 * each day's net on unassigned money rather than through `settleLedgerDay`:
 * the whole deposit funds goals, so how the cash cap splits it between cash
 * and investments doesn't change funding. Nothing is
 * stored, so editing or deleting any past transaction, or closing a goal,
 * re-derives every goal's funding.
 *
 * Each day, in order:
 * 1. A goal whose target came down that day below its funding keeps only its
 *    new target (or what it spent, if more); the rest flows to the open goals
 *    through `reflowToLedgerGoals`.
 * 2. The day's net, leaving out goal purchases (`isGoalPurchase`), settles on
 *    the ledger's unassigned money. The whole deposit counts, whether the
 *    cash cap keeps it in cash or sends it to investments. A positive net
 *    first refills unassigned money that is below zero (an overspent ledger,
 *    or spending that ate into goal money); the rest flows to the goals open
 *    that day (`isGoalOpenOn`), or closing that day, through
 *    `reflowToLedgerGoals`, and what they can't take stays unassigned. A negative net comes out of unassigned
 *    money.
 * 3. Each goal purchase spends its goal's unspent funding. Whatever the
 *    funding can't cover comes out of unassigned money, and the goal's
 *    funding rises to match its purchases, so later funding is never asked to
 *    pay for that purchase a second time. A purchase whose goal isn't among
 *    `goals` is an ordinary expense.
 * 4. Each goal closing that day keeps funding only for what it spent; the
 *    rest flows to the goals still open through `reflowToLedgerGoals`.
 *
 * Each day uses the priorities and targets in force that day
 * (`goalSettingsOn`): a change applies from its day on and never rewrites
 * funding before it. Unassigned money is never handed out later: a new goal,
 * or one whose target went up, fills only from later deposits and closings.
 *
 * @param goals - The ledger's goals, open and closed.
 * @param transactions - The ledger's transactions, all of them.
 */
export function computeLedgerGoalFunding(
  goals: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
): LedgerGoalFunding {
  const byId = new Map(goals.map((goal) => [goal.id, goal]));
  const funded = new Map(goals.map((goal) => [goal.id, 0]));
  const spent = new Map(goals.map((goal) => [goal.id, 0]));
  const inflows: GoalInflow[] = [];
  let unassigned = 0;

  const reflow = (
    date: CalendarDay,
    cents: number,
    closingToday: readonly string[] = [],
  ) => {
    const recipients = goals
      .filter(
        (goal) =>
          isGoalOpenOn(goal, date) ||
          (closingToday.includes(goal.id) &&
            (goal.createdAt === undefined || goal.createdAt <= date)),
      )
      .map((goal) => {
        const settings = goalSettingsOn(goal, date);
        return {
          id: goal.id,
          priority: settings.priority,
          roomCents: Math.max(
            0,
            inCents(settings.targetAmount) - (funded.get(goal.id) ?? 0),
          ),
        };
      });
    let given = 0;
    for (const [id, share] of Object.entries(
      reflowToLedgerGoals(recipients, cents),
    )) {
      funded.set(id, (funded.get(id) ?? 0) + share);
      given += share;
    }
    unassigned += cents - given;
  };

  for (const day of ledgerEventDays(goals, transactions)) {
    for (const goal of goals) {
      const keep = Math.max(
        inCents(goalSettingsOn(goal, day.date).targetAmount),
        spent.get(goal.id) ?? 0,
      );
      const excess = (funded.get(goal.id) ?? 0) - keep;
      if (excess > 0) {
        funded.set(goal.id, keep);
        reflow(day.date, excess);
      }
    }

    if (day.netCents > 0) {
      const refill = Math.min(day.netCents, Math.max(0, -unassigned));
      unassigned += refill;
      const toGoals = day.netCents - refill;
      if (toGoals > 0) {
        inflows.push({ date: day.date, amount: toGoals / 100 });
        // A goal closing today still takes today's deposits: they come before
        // its purchase, and its closing gives back what it doesn't spend.
        reflow(day.date, toGoals, day.closingGoalIds);
      }
    } else {
      unassigned += day.netCents;
    }

    for (const { goalId, cents } of day.purchases) {
      if (!byId.has(goalId)) {
        unassigned -= cents;
        continue;
      }
      const goalSpent = (spent.get(goalId) ?? 0) + cents;
      const goalFunded = funded.get(goalId) ?? 0;
      spent.set(goalId, goalSpent);
      if (goalSpent > goalFunded) {
        unassigned -= goalSpent - goalFunded;
        funded.set(goalId, goalSpent);
      }
    }

    for (const goalId of day.closingGoalIds) {
      const goalSpent = spent.get(goalId) ?? 0;
      const release = (funded.get(goalId) ?? 0) - goalSpent;
      funded.set(goalId, goalSpent);
      if (release > 0) reflow(day.date, release);
    }
  }

  return {
    funded: Object.fromEntries(
      [...funded].map(([id, cents]) => [id, cents / 100]),
    ),
    unassigned: unassigned / 100,
    inflows,
  };
}

/**
 * Gives each goal its funding, derived from its own ledger's transactions
 * (`computeLedgerGoalFunding`). Goals and transactions may span ledgers.
 */
export function withGoalFunding(
  goals: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
): FundedSavingsGoal[] {
  const funded: Record<string, number> = {};
  for (const ledgerId of new Set(goals.map((goal) => goal.ledgerId))) {
    Object.assign(
      funded,
      computeLedgerGoalFunding(
        goals.filter((goal) => goal.ledgerId === ledgerId),
        transactions.filter((tx) => tx.ledgerId === ledgerId),
      ).funded,
    );
  }
  return goals.map((goal) => ({
    ...goal,
    fundedAmount: funded[goal.id] ?? 0,
  }));
}
