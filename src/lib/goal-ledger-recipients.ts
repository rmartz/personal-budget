import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  closedSince,
  isGoalOpenOn,
  type ReflowRecipient,
} from "@/lib/goal-reflow";
import { goalSettingsOn } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** Each goal's funding and spending so far in a replay, in cents by goal id. */
export interface GoalBalances {
  funded: ReadonlyMap<string, number>;
  spent: ReadonlyMap<string, number>;
}

/**
 * What a goal can be funded up to on `date`, in cents: its target in force
 * that day, or what it has spent if that is more, so a goal bought ahead of
 * its funding is owed the difference. The stored target never changes, so
 * deleting a purchase brings the cap back down to it.
 */
export function goalCapCents(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  spentCents: number,
): number {
  return Math.max(
    dollarsToWholeCents(goalSettingsOn(goal, date).targetAmount),
    spentCents,
  );
}

/** What a goal owes for purchases beyond its funding, in cents; 0 if none. */
export function owedCents(goalId: string, balances: GoalBalances): number {
  return Math.max(
    0,
    (balances.spent.get(goalId) ?? 0) - (balances.funded.get(goalId) ?? 0),
  );
}

/**
 * A goal that moves away and back on one day shares that day once, through
 * whichever of its records here arrived first: the funding a later one
 * brings already holds that share (`moveGoalWithFunding` replays through the
 * move day). Move ids are push keys, so they sort in the order the moves were
 * made, and a record that claims no arrival was here first.
 */
function isBackOn(
  goals: BudgetLedgerSavingsGoal[],
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
): boolean {
  const identity = (g: BudgetLedgerSavingsGoal) => g.movedGoalId ?? g.id;
  const arrival = goal.arrivalTransferId;
  return (
    arrival !== undefined &&
    goal.createdAt === date &&
    goals.some(
      (other) =>
        other.id !== goal.id &&
        identity(other) === identity(goal) &&
        // It took part that day: open, or closing as it left.
        (isGoalOpenOn(other, date) || other.closedAt === date) &&
        (other.arrivalTransferId === undefined ||
          other.arrivalTransferId < arrival),
    )
  );
}

function recipientOn(
  goals: BudgetLedgerSavingsGoal[],
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  closingToday: readonly string[],
  balances: GoalBalances,
): ReflowRecipient[] {
  if (isBackOn(goals, goal, date)) return [];
  const started = goal.createdAt === undefined || goal.createdAt <= date;
  const isClosing = started && closingToday.includes(goal.id);
  if (isGoalOpenOn(goal, date) || isClosing) {
    const cap = goalCapCents(goal, date, balances.spent.get(goal.id) ?? 0);
    return [
      {
        id: goal.id,
        priority: goalSettingsOn(goal, date).priority,
        ranksAhead: isClosing,
        roomCents: Math.max(0, cap - (balances.funded.get(goal.id) ?? 0)),
      },
    ];
  }
  // A closed goal still owed for its purchases is repaid at the priority it
  // closed with, ahead of the open goal that took that number.
  const closedOn = started ? closedSince(goal, date) : undefined;
  const owed = owedCents(goal.id, balances);
  if (closedOn === undefined || owed === 0) return [];
  return [
    {
      id: goal.id,
      priority: goalSettingsOn(goal, closedOn).priority,
      ranksAhead: true,
      roomCents: owed,
    },
  ];
}

/**
 * The goals that take a share of money coming to the ledger on `date`, each
 * with its room: the goals open that day, or closing that day
 * (`closingToday`), up to their cap (`goalCapCents`), and the closed goals
 * still owed for their purchases, up to what they owe.
 */
export function ledgerReflowRecipients(
  goals: BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  closingToday: readonly string[],
  balances: GoalBalances,
): ReflowRecipient[] {
  return goals.flatMap((goal) =>
    recipientOn(goals, goal, date, closingToday, balances),
  );
}
