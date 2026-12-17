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

/** A goal taking a share that day, before its rank among the others. */
type Placed =
  | { goal: BudgetLedgerSavingsGoal; priority: number; roomCents: number }
  | {
      closedOn: CalendarDay;
      closedWith: number;
      goal: BudgetLedgerSavingsGoal;
      roomCents: number;
    };

function placedOn(
  goals: BudgetLedgerSavingsGoal[],
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  closingToday: readonly string[],
  balances: GoalBalances,
): Placed[] {
  if (isBackOn(goals, goal, date)) return [];
  const started = goal.createdAt === undefined || goal.createdAt <= date;
  const { priority } = goalSettingsOn(goal, date);
  const room = () => {
    const cap = goalCapCents(goal, date, balances.spent.get(goal.id) ?? 0);
    return Math.max(0, cap - (balances.funded.get(goal.id) ?? 0));
  };
  if (isGoalOpenOn(goal, date)) return [{ goal, priority, roomCents: room() }];
  if (started && closingToday.includes(goal.id)) {
    return [{ closedOn: date, closedWith: priority, goal, roomCents: room() }];
  }
  const closedOn = started ? closedSince(goal, date) : undefined;
  const owed = owedCents(goal.id, balances);
  if (closedOn === undefined || owed === 0) return [];
  const { priority: closedWith } = goalSettingsOn(goal, closedOn);
  return [{ closedOn, closedWith, goal, roomCents: owed }];
}

/** The same goal across its records here, before and after a move. */
const identity = (goal: BudgetLedgerSavingsGoal) => goal.movedGoalId ?? goal.id;

/**
 * The open priority a goal that closed on `closedOn` ranks just after on
 * `date`: the lowest-ranked of the goals that ranked above it when it closed
 * and are still open, wherever they stand by now, or 0 if none are. So it
 * never takes money ahead of a goal that outranked it, and every goal it
 * outranked, created later or moved back since included, stays behind it.
 */
function anchorOn(
  goals: BudgetLedgerSavingsGoal[],
  closedOn: CalendarDay,
  closedWith: number,
  date: CalendarDay,
): number {
  const above = new Set(
    goals
      .filter(
        (g) =>
          isGoalOpenOn(g, closedOn) &&
          goalSettingsOn(g, closedOn).priority < closedWith,
      )
      .map(identity),
  );
  return Math.max(
    0,
    ...goals
      .filter((g) => isGoalOpenOn(g, date) && above.has(identity(g)))
      .map((g) => goalSettingsOn(g, date).priority),
  );
}

type Closed = Extract<Placed, { closedOn: CalendarDay }>;

/**
 * Whether closed goal `a` ranks ahead of `b`, both just after the same open
 * goal: by how they stood when the later of them closed. A goal that was not
 * open then came after.
 */
function isAhead(a: Closed, b: Closed): boolean {
  if (a.closedOn === b.closedOn) {
    return a.closedWith === b.closedWith
      ? a.goal.id < b.goal.id
      : a.closedWith < b.closedWith;
  }
  const [first, later] = a.closedOn < b.closedOn ? [a, b] : [b, a];
  const firstAhead =
    !isGoalOpenOn(later.goal, first.closedOn) ||
    first.closedWith <= goalSettingsOn(later.goal, first.closedOn).priority;
  return firstAhead === (first === a);
}

/**
 * The goals that take a share of money coming to the ledger on `date`, each
 * with its room: the goals open that day at their priority, up to their cap
 * (`goalCapCents`); the goals closing that day (`closingToday`), likewise;
 * and the closed goals still owed for their purchases, up to what they owe.
 * A closing or closed goal ranks where it stood when it closed, just after
 * the goals that were above it then (`anchorOn`), at a fractional priority
 * between two open goals' priorities; several there keep their order from
 * then (`isAhead`).
 */
export function ledgerReflowRecipients(
  goals: BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  closingToday: readonly string[],
  balances: GoalBalances,
): ReflowRecipient[] {
  const placed = goals.flatMap((goal) =>
    placedOn(goals, goal, date, closingToday, balances),
  );
  const anchors = new Map(
    placed
      .filter((p): p is Closed => "closedOn" in p)
      .map((p) => [p, anchorOn(goals, p.closedOn, p.closedWith, date)]),
  );
  return placed.map((p) => {
    if (!("closedOn" in p)) {
      return { id: p.goal.id, priority: p.priority, roomCents: p.roomCents };
    }
    const anchor = anchors.get(p) ?? 0;
    const peers = [...anchors].filter(([, a]) => a === anchor).map(([c]) => c);
    const place = peers.filter((c) => c !== p && isAhead(c, p)).length;
    return {
      id: p.goal.id,
      priority: anchor + (place + 1) / (peers.length + 1),
      roomCents: p.roomCents,
    };
  });
}
