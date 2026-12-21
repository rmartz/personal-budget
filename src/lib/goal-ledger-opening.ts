import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  type LedgerEventDay,
  withSpendingNetted,
} from "@/lib/goal-ledger-events";
import {
  type GoalBalances,
  goalRoomCents,
  owedCents,
} from "@/lib/goal-ledger-recipients";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * What a record created with an opening amount (`openingAmount`, #1068)
 * takes when it is created, in cents: the smallest of its opening amount, its
 * room below its cap, and `sourceCents`, the money it may draw on. Never
 * below zero, so a record never starts out owing. A budget draws on the
 * ledger's free money (`ledgerOpenings`); goals' "Already saved" (#849)
 * passes its own source.
 */
export function openingCents(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  balances: GoalBalances,
  sourceCents: number,
): number {
  if (goal.openingAmount === undefined) return 0;
  return Math.max(
    0,
    Math.min(
      dollarsToWholeCents(goal.openingAmount),
      goalRoomCents(goal, date, [], balances),
      sourceCents,
    ),
  );
}

/**
 * The part of `day` (`LedgerEventDay.netParts`) a record created that day
 * opens before: the moment it was created, after the money recorded earlier
 * that day and before the money recorded later (#1039). A record created
 * with no time opens at the start of its day. `undefined` when it wasn't
 * created that day.
 */
export function openingPart(
  goal: Pick<BudgetLedgerSavingsGoal, "createdAt" | "id">,
  day: Pick<LedgerEventDay, "date" | "timedCreations">,
): number | undefined {
  if (goal.createdAt !== day.date) return undefined;
  // An untimed record isn't listed: -1 + 1 is the start of the day.
  return day.timedCreations.indexOf(goal.id) + 1;
}

/**
 * Opens the ledger's records that have an opening amount as the replay
 * reaches the moment each was created (`openingPart`). Each takes its
 * opening (`openingCents`) from the ledger's free money: unassigned money
 * less everything every goal and budget owes by then, or the money held for
 * overspending if that is more. So it is never below zero, and leaves alone
 * what other records hold and what is held.
 * It isn't a deposit, so it never counts towards a budget's monthly
 * collection or the goal-ETA deposit rate. `opened` keeps what each took, in
 * cents.
 *
 * An opening is a withdrawal at a fixed moment, so the day's spending nets
 * against its deposits (`netted`) only on the same side of it: spending
 * recorded after a budget opened never shrinks its opening, and comes out of
 * unassigned money, below zero if need be, as it would on a later day.
 */
export function ledgerOpenings(
  goals: readonly BudgetLedgerSavingsGoal[],
  balances: GoalBalances & { funded: Map<string, number> },
) {
  const opening = goals
    .filter((goal) => goal.openingAmount !== undefined)
    .sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  const opened = new Map<string, number>();
  // The parts of `day` some record opens before, after the first.
  const boundaries = (day: LedgerEventDay) =>
    [
      ...new Set(
        opening.flatMap((goal) => {
          const part = openingPart(goal, day);
          return part !== undefined && part > 0 ? [part] : [];
        }),
      ),
    ].sort((a, b) => a - b);
  return {
    opened,
    /**
     * The day's parts with its spending netted against its deposits
     * (`withSpendingNetted`) within each stretch between openings.
     */
    netted: (day: LedgerEventDay, parts: readonly number[]): number[] => {
      const cuts = [0, ...boundaries(day), parts.length];
      return cuts
        .slice(1)
        .flatMap((end, index) =>
          withSpendingNetted(parts.slice(cuts[index], end)),
        );
    },
    /**
     * Opens the records created just before part `part` of `day`, and
     * returns what they took out of `unassignedCents`, of which `heldCents`
     * is held for overspending.
     */
    open: (
      day: LedgerEventDay,
      part: number,
      unassignedCents: number,
      heldCents: number,
    ) => {
      // What each record had spent by then: the day's purchases settle after
      // its deposits, but those recorded earlier already owe.
      const spent = new Map(balances.spent);
      for (const purchase of day.purchases)
        if (purchase.part < part)
          spent.set(
            purchase.goalId,
            (spent.get(purchase.goalId) ?? 0) + purchase.cents,
          );
      let taken = 0;
      for (const goal of opening) {
        if (openingPart(goal, day) !== part) continue;
        const owed = goals.reduce(
          (sum, other) =>
            sum + owedCents(other.id, { funded: balances.funded, spent }),
          0,
        );
        // Held money stays held even once what it covered is repaid: it
        // goes to the goals when it is let go.
        const take = openingCents(
          goal,
          day.date,
          balances,
          unassignedCents - taken - Math.max(owed, heldCents),
        );
        if (take <= 0) continue;
        balances.funded.set(
          goal.id,
          (balances.funded.get(goal.id) ?? 0) + take,
        );
        opened.set(goal.id, take);
        taken += take;
      }
      return taken;
    },
  };
}
