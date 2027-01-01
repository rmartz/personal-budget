import type { CollectedCents } from "@/lib/budgets/budget-allowance";
import { beyondCapCents } from "@/lib/budgets/cadence-allowance";
import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
} from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
} from "@/lib/firebase/schema/savings-goals";
import { type GoalBalances, goalCapCents } from "@/lib/goal-ledger-recipients";
import { goalBeforeChange, mayGiveBackOn } from "@/lib/goal-settings";

/**
 * Follows, month by month as the replay runs, how much of what each Bill held
 * when the month began it still has (#1354), in `held`: everything collected
 * for earlier months and not spent before it, an opening taken or money
 * earmarked during it added, and what a lower amount or payment gave back
 * taken off. The
 * month's own payments and collections, and money collected ahead for it,
 * stay out, so its other deposits never change the figure. Earmarks
 * (`fundEarmarks`) and changes (`settleBillChange`) write to `held` themselves.
 * A Bill's allowances (`cadenceAllowance`) and its row's figures both start
 * from it. Working it back from what a Bill holds at the end can't tell a
 * deposit's money given back from money held before (#1358).
 * It relies on Bills never closing or reopening.
 * `collectedFor` reads what a Bill has collected for a month, in cents.
 */
export function monthStartTracker(
  goals: readonly BudgetLedgerSavingsGoal[],
  balances: GoalBalances,
  billMoney: CollectedCents["bills"],
  collectedFor: (goalId: string, month: string) => number,
  throughMonth: string | undefined,
) {
  const { held } = billMoney;
  const bills = goals.filter(isBill);
  const spentBefore = new Map<string, number>();
  const hasOpened = new Set<string>();
  const spentOf = (id: string) => balances.spent.get(id) ?? 0;
  let current: string | undefined;
  let ended: ReadonlyMap<string, number> | undefined;

  const begin = (month: string) => {
    if (current !== undefined && month <= current) return;
    // The figures of `throughMonth`, when the replay runs on past it.
    if (current === throughMonth && current !== undefined)
      ended = new Map(held);
    current = month;
    for (const goal of bills) {
      const spent = spentOf(goal.id);
      spentBefore.set(goal.id, spent);
      held.set(
        goal.id,
        (balances.funded.get(goal.id) ?? 0) -
          spent -
          collectedFor(goal.id, month),
      );
    }
    // A Bill lowered on the 1st begins the month, and pays, as it was before.
    const first = firstCalendarDayOfMonth(month);
    applyCaps(first, (goal) =>
      mayGiveBackOn(goal, first) ? goalBeforeChange(goal, first) : goal,
    );
  };

  // A cap counts all a Bill has spent; the figure, only its spending
  // before the month.
  const applyCaps = (
    date: CalendarDay,
    settle = (goal: BudgetLedgerSavingsGoal) => goal,
  ) => {
    for (const goal of bills) {
      const cap =
        goalCapCents(settle(goal), date, spentOf(goal.id)) +
        beyondCapCents(settle(goal), date, billMoney) -
        (spentBefore.get(goal.id) ?? 0);
      held.set(goal.id, Math.min(held.get(goal.id) ?? 0, cap));
    }
  };

  return {
    /** Call as each day starts, before anything that day settles. */
    startMonth: (date: CalendarDay) => {
      begin(calendarDayMonth(date));
    },
    /** Call once the day's changes have settled. */
    applyCaps: (date: CalendarDay) => {
      applyCaps(date);
    },
    /** Call as openings (`opened`, in cents) are taken on `date`. */
    addOpenings: (date: CalendarDay, opened: ReadonlyMap<string, number>) => {
      const openedNow = bills.filter(
        ({ id }) => opened.has(id) && !hasOpened.has(id),
      );
      if (openedNow.length === 0) return;
      for (const { id } of openedNow) {
        hasOpened.add(id);
        held.set(id, (held.get(id) ?? 0) + (opened.get(id) ?? 0));
      }
      // The ledger takes back what an opening holds past its cap.
      applyCaps(date);
    },
    /**
     * The figure of each Bill by id, in cents, below zero for one that
     * owed. Call it at the replay's end. Empty without a `throughMonth`.
     */
    finish: (): ReadonlyMap<string, number> => {
      if (throughMonth === undefined) return new Map();
      if ((current ?? "") < throughMonth) begin(throughMonth);
      return ended ?? held;
    },
  };
}
