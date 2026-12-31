/** What a change finds in a Budget's current period (`period-money-change.ts`). */
import {
  currentPeriod,
  ownBalanceCents,
  type PeriodMoney,
} from "@/lib/budgets/period-money";
import { earlierRoom } from "@/lib/budgets/period-money-fill";
import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
} from "@/lib/dates";

/** What the Budget holds unspent, and all it has spent, in cents. */
export interface Holding {
  held: number;
  spent: number;
}

/**
 * What the current period really has of its own money, when `left` is all the
 * Budget has outside later periods. Money that covered what earlier periods
 * spent `ahead` still counts as this one's (`filled`), but it is gone, so
 * every change to the periods starts from here. `owed` is what of it a later
 * deposit wouldn't give those periods first.
 */
export function ownMoney(money: PeriodMoney, left: number, spent: number) {
  const own = ownBalanceCents(money, spent);
  const ahead = Math.max(0, own - left);
  return {
    ahead,
    kept: Math.max(0, own - ahead),
    owed: Math.max(0, ahead - earlierRoom(money)),
  };
}

/**
 * Takes what was settled (#1398) back out of the current period, which is
 * about to end early: its carryover cap bounds what ended periods collect.
 * After a higher `cap`, or none, it stays, as that brings no money back.
 */
export function unsettleEnding(money: PeriodMoney, cap = Infinity) {
  const current = currentPeriod(money);
  if (cap > (current.settledCap ?? Infinity)) return;
  current.filled -= current.settled ?? 0;
  current.settled = 0;
}

/**
 * Ends the current period early, on `date`: it only still needs what it spent,
 * and `owed`, what earlier spending took of its money (`ownMoney`). This
 * month's deposits still pay for that if it began last month, as they would
 * have until the next period began.
 */
export function endCurrent(
  money: PeriodMoney,
  date: CalendarDay,
  spent: number,
  owed: number,
) {
  const current = currentPeriod(money);
  const used = Math.max(0, spent - money.spentBefore) + owed;
  const monthStart = firstCalendarDayOfMonth(calendarDayMonth(date));
  if (current.start < monthStart) current.start = monthStart;
  current.amountAtEnd = Math.min(money.amount, used);
}
