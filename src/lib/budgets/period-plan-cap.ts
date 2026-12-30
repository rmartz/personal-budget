/**
 * The carryover cap of a Budget with a period plan (`period-plan.ts`): what
 * never counts towards it, and where the money past it goes first.
 */
import {
  type BudgetMonthCollections,
  centsFor,
  setCents,
} from "@/lib/budgets/budget-months";
import {
  ownLeftCents,
  type PeriodPlan,
  plannedLeftCents,
  type ReplayState,
  shortCents,
} from "@/lib/budgets/period-plan";
import { paidForPlan } from "@/lib/budgets/period-plan-raise";
import { type CalendarDay, shiftIsoMonth } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { goalSettingsOn } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { periodsLeftInMonth } from "@/lib/schedule";

/**
 * What a Budget may hold on `date` beyond its carryover cap, in cents: its
 * current period's own amount less that period's spending, what its later
 * periods this month and its buffer need, and what it collected for next
 * month. So the cap limits only what earlier periods left. `spentCents` is
 * everything it has spent.
 */
export function periodHeadroomCents(
  goalId: string,
  plan: PeriodPlan,
  date: CalendarDay,
  spentCents: number,
  forMonth: BudgetMonthCollections,
): number {
  const { collectedSince, plan: paidFor } = paidForPlan(goalId, plan, forMonth);
  return (
    centsFor(forMonth, goalId, shiftIsoMonth(plan.month, 1)) +
    collectedSince +
    ownLeftCents(paidFor, spentCents) +
    periodsLeftInMonth(paidFor.cadence, date) * paidFor.periodCents +
    paidFor.bufferEnd +
    paidFor.surplus
  );
}

/**
 * `plan` once leftover money above its Budget's carryover cap counts towards
 * what its month has still to collect, so only what the month doesn't need
 * goes back to the ledger (`periodHeadroomCents`). While a raise waits, the
 * leftover counts only towards what the earlier amount needed, and the raise
 * itself carries over no more than the cap either: it collects that much less.
 */
export function withExcessCounted(
  goal: BudgetLedgerSavingsGoal,
  plan: PeriodPlan,
  date: CalendarDay,
  state: ReplayState,
): PeriodPlan {
  const { targetAmount } = goalSettingsOn(goal, date);
  if (targetAmount === undefined) return plan;
  const { forMonth } = state;
  const spent = state.balances.spent.get(goal.id) ?? 0;
  const pastCap = (of: PeriodPlan) =>
    plannedLeftCents(goal.id, of, date, state) -
    ownLeftCents(of, spent) -
    dollarsToWholeCents(targetAmount);
  const { collectedSince, plan: paidFor } = paidForPlan(
    goal.id,
    plan,
    forMonth,
  );
  const excess = Math.max(0, pastCap(paidFor) - collectedSince);
  const counted = Math.min(shortCents(goal.id, paidFor, forMonth), excess);
  const raiseExcess =
    paidFor === plan
      ? 0
      : Math.min(
          shortCents(goal.id, plan, forMonth),
          Math.max(0, pastCap(plan) - (excess - counted)),
        );
  if (counted > 0)
    setCents(
      forMonth,
      goal.id,
      plan.month,
      centsFor(forMonth, goal.id, plan.month) + counted,
    );
  return raiseExcess === 0
    ? plan
    : {
        ...plan,
        collects: plan.collects - Math.max(0, raiseExcess - counted),
      };
}
