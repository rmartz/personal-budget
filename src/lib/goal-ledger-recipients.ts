import { cadenceCapCents } from "@/lib/budgets/cadence-allowance";
import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
  isBudget,
} from "@/lib/firebase/schema/savings-goals";
import {
  goalIdentity,
  inRankOrder,
  type Placed,
} from "@/lib/goal-ledger-ranking";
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
 * deleting a purchase brings the cap back down to it. A budget's cap is its
 * target plus what it has spent, so what it holds unspent never passes the
 * target however much was spent before. A budget with no cap that day
 * (#1082) has no limit: its monthly amount bounds what it collects. A Bill's
 * cap is derived from its cadence, and that derived cap is the least a
 * budget with a cadence may have (#1291, `cadenceCapCents`).
 */
export function goalCapCents(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  spentCents: number,
): number {
  const { targetAmount } = goalSettingsOn(goal, date);
  const derived = isBudget(goal) ? cadenceCapCents(goal, date) : undefined;
  if (targetAmount === undefined)
    return derived === undefined || !isBill(goal)
      ? Infinity
      : derived + spentCents;
  const targetCents = Math.max(dollarsToWholeCents(targetAmount), derived ?? 0);
  return isBudget(goal)
    ? targetCents + spentCents
    : Math.max(targetCents, spentCents);
}

/** What a goal owes for purchases beyond its funding, in cents; 0 if none. */
export function owedCents(goalId: string, balances: GoalBalances): number {
  return Math.max(
    0,
    (balances.spent.get(goalId) ?? 0) - (balances.funded.get(goalId) ?? 0),
  );
}

/**
 * What a goal can take on `date`, in cents: up to its cap while it is open or
 * on the day it closes; once closed, only what it still owes; nothing once
 * deleted, or on the day it is deleted while it owes, since unassigned money
 * settles that. A goal not created yet has its whole cap, unless it had
 * already closed by then, as a goal that moved here closed can have: only a
 * deposit earmarked for it reaches it that early. `headroomCents` is what a
 * budget may hold beyond its cap (`budgetHeadroomCents`, #1156).
 */
export function goalRoomCents(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  closingToday: readonly string[],
  balances: GoalBalances,
  headroomCents = 0,
): number {
  const owed = owedCents(goal.id, balances);
  const cap =
    goalCapCents(goal, date, balances.spent.get(goal.id) ?? 0) + headroomCents;
  const upToCap = Math.max(0, cap - (balances.funded.get(goal.id) ?? 0));
  if (isGoalOpenOn(goal, date)) return upToCap;
  if (closingToday.includes(goal.id))
    return goal.deletedAt === date && owed > 0 ? 0 : upToCap;
  if (closedSince(goal, date) !== undefined) return owed;
  return goal.createdAt !== undefined && date < goal.createdAt ? upToCap : 0;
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
  const arrival = goal.arrivalTransferId;
  return (
    arrival !== undefined &&
    goal.createdAt === date &&
    goals.some(
      (other) =>
        other.id !== goal.id &&
        goalIdentity(other) === goalIdentity(goal) &&
        // It took part that day: open, or closing as it left.
        (isGoalOpenOn(other, date) || other.closedAt === date) &&
        (other.arrivalTransferId === undefined ||
          other.arrivalTransferId < arrival),
    )
  );
}

function placedOn(
  goals: BudgetLedgerSavingsGoal[],
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  closingToday: readonly string[],
  balances: GoalBalances,
): Placed[] {
  const isCreated = goal.createdAt === undefined || goal.createdAt <= date;
  if (!isCreated || isBackOn(goals, goal, date)) return [];
  const { priority } = goalSettingsOn(goal, date);
  const roomCents = goalRoomCents(goal, date, closingToday, balances);
  if (isGoalOpenOn(goal, date)) return [{ goal, priority, roomCents }];
  if (closingToday.includes(goal.id))
    return [{ closedOn: date, goal, priority, roomCents }];
  const closedOn = closedSince(goal, date);
  return closedOn === undefined || roomCents === 0
    ? []
    : [{ closedOn, goal, owing: true, priority, roomCents }];
}

/**
 * The goals that take a share of money coming to the ledger on `date`, each
 * with its room and its rank (1 the best, as `priority`): the goals open that
 * day, up to their cap (`goalCapCents`); the goals closing that day
 * (`closingToday`), likewise; and the closed goals still owed for their
 * purchases, up to what they owe. A closing or closed goal ranks where it
 * stood when it closed, a goal leaving that day (`leavingToday`) where it
 * stood that day, and the closed goals still owed rank ahead of the rest
 * (`inRankOrder`).
 */
export function ledgerReflowRecipients(
  goals: BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  closingToday: readonly string[],
  balances: GoalBalances,
  leavingToday: readonly string[] = [],
): ReflowRecipient[] {
  const placed = goals.flatMap((goal) =>
    placedOn(goals, goal, date, closingToday, balances),
  );
  return inRankOrder(goals, placed, leavingToday).flatMap((rank, index) =>
    rank.map((p) => ({
      id: p.goal.id,
      priority: index + 1,
      roomCents: p.roomCents,
      ...(p.goal.movedGoalId === undefined
        ? {}
        : { tieBreakId: p.goal.movedGoalId }),
    })),
  );
}

/**
 * Funds one goal up to its room (`roomOf`), and returns what of `cents` it
 * couldn't take. A goal not in `goals` takes none.
 */
export function fundUpTo(
  funded: Map<string, number>,
  goals: readonly BudgetLedgerSavingsGoal[],
  goalId: string,
  cents: number,
  roomOf: (goal: BudgetLedgerSavingsGoal) => number,
): number {
  const goal = goals.find((g) => g.id === goalId);
  if (goal === undefined) return cents;
  const kept = Math.max(0, Math.min(cents, roomOf(goal)));
  funded.set(goal.id, (funded.get(goal.id) ?? 0) + kept);
  return cents - kept;
}
