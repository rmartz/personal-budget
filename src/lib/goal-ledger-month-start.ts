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

/**
 * Follows, as the replay runs, how much of what each Bill held when
 * `throughMonth` began it still has (#1354): everything collected for
 * earlier months and not spent before it, an opening taken during it added,
 * and what a lowered cap gave back taken off. The month's own payments and
 * collections, and money collected ahead for it, stay out, so its deposits
 * never change the figure. Working it back from what a Bill holds at the end
 * can't tell a deposit's money given back from money held before.
 * It relies on Bills never closing, reopening or taking earmarked deposits.
 * `collectedFor` reads what a Bill has collected for a month, in cents.
 */
export function monthStartTracker(
  goals: readonly BudgetLedgerSavingsGoal[],
  balances: GoalBalances,
  collectedFor: (goalId: string, month: string) => number,
  throughMonth: string | undefined,
) {
  const bills = goals.filter(isBill);
  const held = new Map<string, number>();
  const spentBefore = new Map<string, number>();
  const spentOf = (id: string) => balances.spent.get(id) ?? 0;
  let hasBegun = false;

  // The month begins before the first event dated in it or after it.
  const begin = (month: string) => {
    if (hasBegun) return;
    hasBegun = true;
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
    applyCaps(firstCalendarDayOfMonth(month));
  };

  // A cap counts all a Bill has spent; the figure, only its spending
  // before the month.
  const applyCaps = (date: CalendarDay) => {
    for (const goal of bills) {
      const cap =
        goalCapCents(goal, date, spentOf(goal.id)) -
        (spentBefore.get(goal.id) ?? 0);
      held.set(goal.id, Math.min(held.get(goal.id) ?? 0, cap));
    }
  };

  /** Call before the caps of `date` are applied. */
  const startDay = (date: CalendarDay) => {
    const month = calendarDayMonth(date);
    if (throughMonth === undefined || month < throughMonth) return;
    begin(throughMonth);
    if (month === throughMonth) applyCaps(date);
  };

  return {
    startDay,
    /** Call once the openings of `date` (`opened`, in cents) are taken. */
    addOpenings: (date: CalendarDay, opened: ReadonlyMap<string, number>) => {
      if (calendarDayMonth(date) !== throughMonth) return;
      for (const goal of bills)
        if (goal.createdAt === date)
          held.set(
            goal.id,
            (held.get(goal.id) ?? 0) + (opened.get(goal.id) ?? 0),
          );
      // The ledger takes back what an opening holds past its cap.
      applyCaps(date);
    },
    /**
     * The figure of each Bill by id, in cents, below zero for one that
     * owed. Call it at the replay's end. Empty without a `throughMonth`.
     */
    finish: (): ReadonlyMap<string, number> => {
      if (throughMonth !== undefined) begin(throughMonth);
      return held;
    },
  };
}
