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
import { paidForPlan, unpaidRaise } from "@/lib/budgets/period-plan-raise";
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

/** What leftover money above a carryover cap does to a plan. */
interface ExcessCounted {
  plan: PeriodPlan;
  /** What the month doesn't need of it, which goes back to the ledger. */
  givenBack: number;
}

/** `withExcessCounted` for a cap of `capCents`. */
function countExcess(
  goalId: string,
  plan: PeriodPlan,
  capCents: number,
  date: CalendarDay,
  state: ReplayState,
): ExcessCounted {
  const { forMonth } = state;
  const spent = state.balances.spent.get(goalId) ?? 0;
  const pastCap = (of: PeriodPlan) =>
    plannedLeftCents(goalId, of, date, state) -
    ownLeftCents(of, spent) -
    capCents;
  // The raise itself carries over no more than the cap either.
  const collectsLess = (givenBack: number) =>
    Math.min(
      shortCents(goalId, plan, forMonth),
      Math.max(0, pastCap(plan) - givenBack),
    );
  const unpaid = unpaidRaise(goalId, plan, forMonth);
  if (unpaid !== undefined) {
    const before = countExcess(goalId, unpaid, capCents, date, state);
    return {
      givenBack: before.givenBack,
      plan: {
        ...plan,
        collects: plan.collects - collectsLess(before.givenBack),
        raise: {
          aheadAt: plan.raise?.aheadAt ?? 0,
          from: before.plan,
          unpaidAt: centsFor(forMonth, goalId, plan.month),
        },
      },
    };
  }
  const { collectedSince, plan: paidFor } = paidForPlan(goalId, plan, forMonth);
  const excess = Math.max(0, pastCap(paidFor) - collectedSince);
  const counted = Math.min(shortCents(goalId, paidFor, forMonth), excess);
  if (counted > 0)
    setCents(
      forMonth,
      goalId,
      plan.month,
      centsFor(forMonth, goalId, plan.month) + counted,
    );
  const givenBack = excess - counted;
  return {
    givenBack,
    plan:
      paidFor === plan
        ? plan
        : { ...plan, collects: plan.collects - collectsLess(givenBack) },
  };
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
  return targetAmount === undefined
    ? plan
    : countExcess(goal.id, plan, dollarsToWholeCents(targetAmount), date, state)
        .plan;
}
