/**
 * What a change to a Budget does to the money in its periods
 * (`period-money.ts`, #1376). A higher amount needs nothing here: it only lets
 * each period take more of the money that comes in.
 */
import {
  currentPeriod,
  emptyPeriods,
  laterCents,
  type PeriodMoney,
  type PeriodSettings,
} from "@/lib/budgets/period-money";
import {
  aheadCents,
  fillLater,
  nextMonthNeedCents,
  periodRooms,
  takeFromLater,
} from "@/lib/budgets/period-money-fill";
import {
  endCurrent,
  type Holding,
  ownMoney,
  unsettleEnding,
} from "@/lib/budgets/period-money-own";
import type { CalendarDay } from "@/lib/dates";

/**
 * Keeps what later periods need of `freed`, for this month and as much as
 * next month had (`aheadBefore`), and returns the rest to give back. It never
 * gives back more than the Budget holds: one that spent ahead by more keeps
 * the rest for periods further on.
 */
function settle(
  money: PeriodMoney,
  date: CalendarDay,
  freed: number,
  aheadBefore: number,
  held: number,
): number {
  const { ahead, later } = periodRooms(money, date);
  const keep = Math.min(
    freed,
    later + Math.min(ahead, Math.max(0, aheadBefore - aheadCents(money, date))),
  );
  const released = Math.min(freed - keep, Math.max(0, held));
  fillLater(money, date, freed - released);
  return released;
}

/** Lowers each period to `amount`, and returns what that gives back. */
export function lowerAmount(
  money: PeriodMoney,
  amount: number,
  date: CalendarDay,
  { held, spent }: Holding,
): number {
  const aheadBefore = aheadCents(money, date);
  const current = currentPeriod(money);
  const { ahead } = ownMoney(money, held - laterCents(money), spent);
  // Spending the period's own money paid for, with any ahead of it.
  const paid = Math.min(current.filled, spent - money.spentBefore + ahead);
  const filled = Math.min(current.filled, Math.max(amount, paid));
  let freed = current.filled - filled;
  current.filled = filled;
  money.amount = amount;
  money.paidAmount = Math.min(money.paidAmount, amount);
  for (const [start, cents] of money.later) {
    freed += Math.max(0, cents - amount);
    money.later.set(start, Math.min(cents, amount));
  }
  // Next month keeps no more than it had, nor than it needs.
  const need = nextMonthNeedCents(money, date);
  const past = aheadCents(money, date) - Math.min(aheadBefore, need);
  freed += takeFromLater(money, Math.max(0, past));
  return settle(money, date, freed, aheadBefore, held);
}

/**
 * Starts the periods over with another way to repeat, and returns the money
 * they have and what that gives back. The new periods take what the old ones
 * held, the current one first. What earlier periods spent ahead stays.
 */
export function restartPeriods(
  money: PeriodMoney,
  { amount, cadence, cap }: PeriodSettings,
  date: CalendarDay,
  { held, spent }: Holding,
): { money: PeriodMoney; released: number } {
  const later = laterCents(money);
  const { kept, owed } = ownMoney(money, held - later, spent);
  const pool = later + kept;
  const aheadBefore = aheadCents(money, date);
  const restarted = emptyPeriods(cadence, amount, date, spent);
  const filled = Math.min(amount, pool);
  const { start } = currentPeriod(restarted);
  unsettleEnding(money, cap);
  endCurrent(money, date, spent, owed);
  restarted.begun = [...money.begun, { filled, start }];
  const released = settle(restarted, date, pool - filled, aheadBefore, held);
  return { money: restarted, released };
}
