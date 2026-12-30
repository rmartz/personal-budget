import { capsCarryOverOnly } from "@/lib/budgets/budget-allowance";
import type { CalendarDay } from "@/lib/calendar-day";
import { formatIsoTimestamp } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  isBudget,
} from "@/lib/firebase/schema/savings-goals";
import type { LedgerEventDay } from "@/lib/goal-ledger-events";
import type { LedgerGoalFunding } from "@/lib/goal-ledger-funding-result";
import {
  type GoalBalances,
  goalRoomCents,
  owedCents,
} from "@/lib/goal-ledger-recipients";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * What a record created with an opening amount (`openingAmount`, #1068)
 * takes when it is created, in cents: the smallest of its opening amount, its
 * room below its cap, and `sourceCents`, the money it may draw on. Never
 * below zero, so a record never starts out owing. `ledgerOpenings` passes
 * the ledger's free money; another kind of opening, such as goals'
 * "Already saved" (#849), can pass its own source.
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
      // A budget's opening is its first month's allowance, which its
      // carryover cap doesn't limit (#1156).
      capsCarryOverOnly(goal, date)
        ? Infinity
        : goalRoomCents(goal, date, [], balances),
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

/** A replay run with each listed opening fixed, in cents by record id. */
type OpeningReplay = (
  goals: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
  fixed: Map<string, number>,
) => Pick<LedgerGoalFunding, "opened">;

/**
 * Whether `tx` was recorded before `goal` was created. A goal's transfer out
 * later that day counts too: it leaves at the day's end, and without it the
 * goal would take no share of what comes back as the day starts (#1376).
 */
function recordedBefore(
  tx: BudgetLedgerTransaction,
  goal: BudgetLedgerSavingsGoal,
): boolean {
  if (goal.createdAt === undefined) return false;
  if (tx.date !== goal.createdAt) return tx.date < goal.createdAt;
  if (goalLinkOf(tx)?.kind === "transferOut") return true;
  // Recorded at the moment it was created, it comes after (#1039).
  return (
    goal.createdAtTime !== undefined &&
    formatIsoTimestamp(tx.createdAt) < goal.createdAtTime
  );
}

/**
 * What each record with an opening amount opens with, in cents by id
 * (#1068): what the ledger had free at the moment it was created, worked out
 * by `replay` over only the transactions recorded before then, with the
 * openings before it fixed in turn. So spending recorded later, even that
 * same day, never changes an opening, and the Create Budget dialog, which
 * replays the ledger as it stands, previews exactly this.
 */
export function fixedOpenings(
  goals: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
  replay: OpeningReplay,
): Map<string, number> {
  const fixed = new Map<string, number>();
  const moment = (goal: BudgetLedgerSavingsGoal) =>
    `${goal.createdAt ?? ""}T${goal.createdAtTime ?? ""}`;
  const opening = goals
    .filter((goal) => goal.openingAmount !== undefined)
    .sort(
      (a, b) =>
        moment(a).localeCompare(moment(b)) ||
        a.priority - b.priority ||
        a.id.localeCompare(b.id),
    );
  for (const goal of opening) {
    const before = transactions.filter((tx) => recordedBefore(tx, goal));
    const { opened } = replay(goals, before, fixed);
    fixed.set(goal.id, dollarsToWholeCents(opened[goal.id] ?? 0));
  }
  return fixed;
}

/**
 * Opens the ledger's records that have an opening amount as the replay
 * reaches the moment each was created (`openingPart`). One listed in `fixed`
 * takes that much (`fixedOpenings`), up to its room. Any other budget takes
 * its opening (`openingCents`) from the ledger's free money: unassigned money
 * less everything every goal and budget owes by then, or the money held for
 * overspending if that is more. So it is never below zero, and leaves alone
 * what other records hold and what is held. A goal takes its whole "Already
 * saved" (#849) up to its room, even when that takes the free money below
 * zero.
 * It isn't a deposit, so it never counts towards a budget's monthly
 * collection or the goal-ETA deposit rate. `opened` keeps what each took, in
 * cents. From then on it is like any other money the record holds: closing
 * shares what is unspent of it too (#1376).
 */
export function ledgerOpenings(
  goals: readonly BudgetLedgerSavingsGoal[],
  balances: GoalBalances & { funded: Map<string, number> },
  fixed: ReadonlyMap<string, number>,
) {
  const opening = goals
    .filter((goal) => goal.openingAmount !== undefined)
    .sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  const opened = new Map<string, number>();
  return {
    opened,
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
      const opensNow = opening.filter(
        (goal) => openingPart(goal, day) === part,
      );
      if (opensNow.length === 0) return 0;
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
      for (const goal of opensNow) {
        const owed = goals.reduce(
          (sum, other) =>
            sum + owedCents(other.id, { funded: balances.funded, spent }),
          0,
        );
        // Held money stays held even once what it covered is repaid: it
        // goes to the goals when it is let go. A goal's "Already saved"
        // (#849) is what the user says the goal already holds, so it opens
        // in full even past the free money, taking unassigned money below
        // zero for later deposits to refill.
        const source =
          fixed.get(goal.id) ??
          (isBudget(goal)
            ? unassignedCents - taken - Math.max(owed, heldCents)
            : Infinity);
        const take = openingCents(goal, day.date, balances, source);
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
