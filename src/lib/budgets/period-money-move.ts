/** Moves a Budget's periods to other days (`period-money.ts`, #1307, #1376). */
import {
  currentPeriod,
  laterCents,
  type PeriodMoney,
  sum,
} from "@/lib/budgets/period-money";
import {
  fillLater,
  missing,
  paidBufferCents,
  spreadLowered,
} from "@/lib/budgets/period-money-fill";
import {
  endCurrent,
  type Holding,
  ownMoney,
} from "@/lib/budgets/period-money-own";
import { type CalendarDay, calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import { type Cadence, periodsStartingIn, periodStartOn } from "@/lib/schedule";

/**
 * Begins the period from `start`, which a move put before today, with `given`,
 * and returns what of that it doesn't need. What was spent since `start`
 * counts in it, and `given` only tops up what was left before that.
 */
function beginMoved(
  money: PeriodMoney,
  date: CalendarDay,
  start: CalendarDay,
  given: number,
  left: number,
  spent: number,
): number {
  const [spentBefore = spent] = [...money.spentByDay]
    .filter(([day]) => day >= start)
    .map(([, cents]) => cents);
  const leftBefore = left + spent - spentBefore;
  const { owed } = ownMoney(money, leftBefore, spentBefore);
  const ending = currentPeriod(money);
  const short = missing(money, ending);
  endCurrent(money, date, spentBefore, owed);
  const kept = Math.max(0, leftBefore);
  // A later deposit brings it to what the same deposit before the move would
  // have: what the period now ending was short of counts on top of `kept`.
  const dropped = short - missing(money, ending);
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
  let last = next.length - 1;
  while (last >= 0 && buffer > 0) {
    // The last may hold more than a period's amount (`fillLater`).
    const part = Math.min(buffer, amount, next[last] ?? 0);
    next[last] = (next[last] ?? 0) - part;
    buffer -= part;
    if ((next[last] ?? 0) <= 0) last -= 1;
    const short = cents.at(-1);
    const top = Math.min(part, Math.max(0, amount - (short ?? amount)));
    if (short !== undefined) cents[cents.length - 1] = short + top;
    if (part > top) cents.push(part - top);
  }
  return buffer;
}

/**
 * Moves the periods to other days: each later one keeps its money, in order.
 * If a new period has begun by the new days, it is given its money now, but
 * only what tops up what was left.
 */
export function moveDays(
  money: PeriodMoney,
  cadence: Cadence,
  date: CalendarDay,
  { held, spent }: Holding,
) {
  const left = held - laterCents(money);
  const month = calendarDayMonth(date);
  const start = periodStartOn(cadence, date);
  const begins = start !== undefined && start > currentPeriod(money).start;
  if (begins) spreadLowered(money, date);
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
  // While a lower amount waits, later periods still have the one paid for.
  const perPeriod = Math.max(money.amount, money.paidAmount);
  const unused = addBuffer(cents, next, whole, perPeriod);
  money.cadence = cadence;
  money.later = new Map();
  let spare = 0;
  if (begins)
    spare = beginMoved(money, date, start, cents.shift() ?? 0, left, spent);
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
