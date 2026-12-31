/**
 * What a change to a Budget does to the money in its periods
 * (`period-money.ts`, #1376). A higher amount needs nothing here: it only lets
 * each period take more of the money that comes in.
 */
import {
  currentPeriod,
  emptyPeriods,
  laterCents,
  ownBalanceCents,
  type PeriodMoney,
  sum,
} from "@/lib/budgets/period-money";
import {
  aheadCents,
  earlierRoom,
  fillLater,
  missing,
  nextMonthNeedCents,
  paidBufferCents,
  periodRooms,
  takeFromLater,
} from "@/lib/budgets/period-money-fill";
import { type CalendarDay, calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import { type Cadence, periodsStartingIn, periodStartOn } from "@/lib/schedule";

/** What the Budget holds unspent, and all it has spent, in cents. */
export interface Holding {
  held: number;
  spent: number;
}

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
  const own = ownBalanceCents(money, spent);
  const carried = held - laterCents(money) - own;
  // Spending the period's own money paid for, with any ahead of it.
  const paid = Math.min(
    current.filled,
    current.filled - own + Math.max(0, -carried),
  );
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
 * Ends the current period early: it only still needs what it spent, and
 * `owed`, what earlier spending took of its money.
 */
function endCurrent(money: PeriodMoney, spent: number, owed = 0) {
  const current = currentPeriod(money);
  const used = Math.max(0, spent - money.spentBefore) + owed;
  current.filled = Math.min(current.filled, used);
  current.amountAtEnd = Math.min(money.amount, used);
}

/**
 * Begins the period from `start`, which a move put before today, with `given`,
 * and returns what of that it doesn't need. What was spent since `start`
 * counts in it, and `given` only tops up what was left before that.
 */
function beginMoved(
  money: PeriodMoney,
  start: CalendarDay,
  given: number,
  left: number,
  spent: number,
): number {
  const [spentAtStart = spent] = [...money.spentByDay]
    .filter(([day]) => day >= start)
    .map(([, cents]) => cents);
  const spentBefore = Math.max(money.spentBefore, spentAtStart);
  const leftBefore = left + spent - spentBefore;
  // What was spent ahead before the period now ending, past what a late
  // deposit would still give those periods.
  const ahead = ownBalanceCents(money, spentBefore) - leftBefore;
  const owed = Math.max(0, ahead - earlierRoom(money));
  const ending = currentPeriod(money);
  const short = missing(money, ending);
  endCurrent(money, spentBefore, owed);
  const kept = Math.max(0, leftBefore);
  // A later deposit brings it to what the same deposit before the move would
  // have: what the period now ending was short of counts on top of `kept`.
  const dropped = kept > 0 ? short - missing(money, ending) : 0;
  const filled =
    Math.max(kept, given) - Math.max(0, kept + dropped - money.amount);
  money.begun.push({ filled, start });
  money.spentBefore = spentBefore;
  return Math.min(given, kept);
}

/**
 * Moves up to `most` of the buffer from the last of `next`, what later months'
 * periods hold, to `cents`, this month's: a period at a time, like the rest.
 * Returns what it didn't find there.
 */
function addBuffer(
  cents: number[],
  next: number[],
  most: number,
  amount: number,
): number {
  let buffer = most;
  for (let last = next.length - 1; last >= 0 && buffer > 0; last -= 1) {
    const part = Math.min(buffer, next[last] ?? 0);
    next[last] = (next[last] ?? 0) - part;
    buffer -= part;
    const short = cents.at(-1);
    const top = Math.min(part, short === undefined ? 0 : amount - short);
    if (short !== undefined) cents[cents.length - 1] = short + top;
    if (part > top) cents.push(part - top);
  }
  return buffer;
}

/**
 * Moves the periods to other days: each later one keeps its money, in order.
 * If a new period has begun by the new days, it is given its money now, but
 * only what tops up what was left, so moving back and forth adds nothing.
 */
export function moveDays(
  money: PeriodMoney,
  cadence: Cadence,
  date: CalendarDay,
  { held, spent }: Holding,
) {
  const left = held - laterCents(money);
  const month = calendarDayMonth(date);
  const given = [...money.later].sort(([a], [b]) => (a < b ? -1 : 1));
  const inMonth = (isThis: boolean) =>
    given
      .filter(([day]) => (calendarDayMonth(day) === month) === isThis)
      .map(([, each]) => each);
  // Each month's money stays in it, so a period more this month gets none of
  // what the next one collected, only the buffer kept for such a month.
  const cents = inMonth(true);
  const next = inMonth(false);
  const taken = money.bufferTaken.month === month ? money.bufferTaken.cents : 0;
  const whole = Math.max(0, paidBufferCents(money, month) - taken);
  const unused = addBuffer(cents, next, whole, money.amount);
  const start = periodStartOn(cadence, date);
  money.cadence = cadence;
  money.later = new Map();
  let spare = 0;
  if (start !== undefined && start > currentPeriod(money).start)
    spare = beginMoved(money, start, cents.shift() ?? 0, left, spent);
  for (const day of periodsStartingIn(cadence, month)) {
    const each = day > date ? cents.shift() : undefined;
    if (each !== undefined) money.later.set(day, each);
  }
  spare += sum(cents);
  // What this month doesn't need goes back, to its buffer first.
  const used = Math.max(0, taken + whole - unused - spare);
  money.bufferTaken = { cents: used, month };
  for (let ahead = 1; next.length > 0; ahead += 1)
    for (const day of periodsStartingIn(cadence, shiftIsoMonth(month, ahead))) {
      const each = next.shift();
      if (each !== undefined) money.later.set(day, each);
    }
  fillLater(money, date, spare);
}

/**
 * Starts the periods over with another way to repeat, and returns the money
 * they have and what that gives back. The new periods take what the old ones
 * held, the current one first. What earlier periods spent ahead stays.
 */
export function restartPeriods(
  money: PeriodMoney,
  { amount, cadence }: Pick<PeriodMoney, "amount" | "cadence">,
  date: CalendarDay,
  { held, spent }: Holding,
): { money: PeriodMoney; released: number } {
  const ownLeft = Math.max(0, ownBalanceCents(money, spent));
  const pool = laterCents(money) + ownLeft;
  const aheadBefore = aheadCents(money, date);
  const restarted = emptyPeriods(cadence, amount, date, spent);
  const filled = Math.min(amount, pool);
  endCurrent(money, spent);
  const [current] = restarted.begun;
  restarted.spentByDay = money.spentByDay;
  restarted.begun = [...money.begun, { filled, start: current?.start ?? date }];
  const released = settle(restarted, date, pool - filled, aheadBefore, held);
  return { money: restarted, released };
}
