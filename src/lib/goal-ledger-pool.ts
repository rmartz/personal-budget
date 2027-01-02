import type { CollectedCents } from "@/lib/budgets/budget-allowance";
import {
  budgetCollections,
  recordCollections,
} from "@/lib/budgets/budget-collections";
import {
  type BudgetLedgerSavingsGoal,
  isGoalNotBudget,
} from "@/lib/firebase/schema/savings-goals";
import { createdGoals, type LedgerEventDay } from "@/lib/goal-ledger-events";
import type { goalInflowTracker } from "@/lib/goal-ledger-inflows";
import {
  type GoalBalances,
  ledgerReflowRecipients,
  owedCents,
} from "@/lib/goal-ledger-recipients";
import {
  goalShares,
  type MoneySource,
  mostFlowing,
  totalCents,
} from "@/lib/goal-ledger-split";

/**
 * The ledger's unassigned money as the replay (`computeLedgerGoalFunding`)
 * moves it, in cents, and the part of it held back for goals' overspending
 * (its step 3), which flows on as a deposit would once that shrinks.
 */
export function unassignedPool({
  balances,
  collected,
  goals,
  rate,
}: {
  balances: GoalBalances & { funded: Map<string, number> };
  collected: CollectedCents;
  goals: BudgetLedgerSavingsGoal[];
  rate: ReturnType<typeof goalInflowTracker>;
}) {
  const { funded, spent } = balances;
  let unassigned = 0;
  let held = 0;
  // What was owed when money was last held: a zero release only runs once
  // that shrinks, so it never lets one more cent go on its own.
  let owedWhenHeld = 0;
  // Budgets collect their allowance apart from the goals' split, and their
  // overspending comes off what they collect for themselves (#1453), so none
  // is held for it.
  const goalsOnly = goals.filter(isGoalNotBudget);
  const owed = (goalId: string) => owedCents(goalId, balances);
  const totalOwed = () =>
    goalsOnly.reduce((sum, goal) => sum + owed(goal.id), 0);
  // Unassigned money can fall below what is held: the held part shrinks too.
  const clampHeld = () => {
    held = Math.min(held, Math.max(0, unassigned));
    rate.clamp(held);
  };

  // What a deleted goal still owes comes out of unassigned money (step 6).
  const settleDeleted = (goalId: string) => {
    const debt = owed(goalId);
    if (debt === 0) return;
    unassigned -= debt;
    // Money held for a goal's debt settles it, before free money does.
    // Nothing is held for a budget's, so its debt leaves the hold alone.
    if (goalsOnly.some((goal) => goal.id === goalId))
      held = Math.max(0, held - debt);
    clampHeld();
    funded.set(goalId, spent.get(goalId) ?? 0);
    // Nothing was repaid, so a zero release still has nothing to let go.
    owedWhenHeld = Math.min(owedWhenHeld, totalOwed());
  };

  // Money coming to the goals refills unassigned money below zero first.
  // Then it is held until unassigned money matches the overspending (step
  // 3): what flows on, with what was held before, is the most that one
  // normal split can share while unassigned money still covers what is
  // overspent after it. Shares that repay overspent goals shrink what must
  // be held, so they let that much more flow. Budgets collect their allowance
  // from what flows before the goals share it, whether a deposit brought the
  // money or a record gave it back (#1376), except the record it came from
  // (`MoneySource`). Returns what of `cents` was offered to the goals, taken
  // or not, after the budgets' collections. Held money flows to the records
  // sharing when it is let go, even ones created after the deposit it came
  // from. A goal leaving that day always takes its share (`leavingGoalIds`).
  const fundGoals = (
    day: LedgerEventDay,
    cents: number,
    {
      closingToday,
      fromDeposits = false,
      givenBackBy,
      notYetCreated = [],
    }: MoneySource,
  ) => {
    const takesPart = ({ id }: { id: string }) => id !== givenBackBy;
    const refill = Math.min(cents, Math.max(0, -unassigned));
    unassigned += refill;
    const available = cents - refill + held;
    if (available <= 0) return 0;
    const free = unassigned - held;
    const owedNow = totalOwed();
    const recipients = ledgerReflowRecipients(
      createdGoals(goalsOnly, notYetCreated),
      day.date,
      closingToday,
      balances,
      day.leavingGoalIds,
    ).filter(takesPart);
    const outcome = (flowing: number) => {
      const takes = budgetCollections(
        createdGoals(goals, notYetCreated).filter(takesPart),
        day.date,
        flowing,
        balances,
        collected,
      );
      const { given, repaid, shares } = goalShares(
        recipients,
        flowing,
        totalCents(takes),
        owed,
      );
      const slack = free + available - given - (owedNow - repaid);
      return { given, shares, slack, takes };
    };
    const low = mostFlowing(available, (cents) => outcome(cents).slack);
    const { given, shares, takes } = outcome(low);
    for (const [id, share] of Object.entries({ ...shares, ...takes }))
      funded.set(id, (funded.get(id) ?? 0) + share);
    recordCollections(collected, goals, day.date, takes, balances);
    unassigned = free + available - given;
    held = available - low;
    owedWhenHeld = totalOwed();
    // What budgets collected stays out of the goal-ETA deposit rate.
    const taken = totalCents(takes);
    if (fromDeposits) rate.collected(taken);
    const fromCents = Math.min(low, cents - refill);
    rate.flowed(day.date, {
      released: low - Math.max(fromCents, taken),
      newlyHeld: fromDeposits ? Math.max(0, cents - refill - low) : 0,
      held,
    });
    return Math.max(0, fromCents - taken);
  };

  return {
    /** Adds `cents`, or takes them when below zero. */
    add: (cents: number) => {
      unassigned += cents;
      clampHeld();
    },
    /** Whether overspending shrank since money was held for it. */
    canLetGo: () => held > 0 && totalOwed() < owedWhenHeld,
    fundGoals,
    held: () => held,
    settleDeleted,
    unassigned: () => unassigned,
  };
}
