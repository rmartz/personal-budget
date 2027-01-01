/**
 * What a Budget's periods (`period-money.ts`) still need, and putting money
 * in them or taking it back. All amounts are whole cents.
 */
import {
  type BegunPeriod,
  currentPeriod,
  type PeriodMoney,
  sum,
} from "@/lib/budgets/period-money";
import { type CalendarDay, calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import {
  type Cadence,
  periodsStartingIn,
  proratedSetAsideCents,
} from "@/lib/schedule";

export const missing = (money: PeriodMoney, period: BegunPeriod) =>
  Math.max(
    0,
    Math.min(money.amount, period.amountAtEnd ?? Infinity) - period.filled,
  );

/** The periods of `month` that begin after `date`. */
const startsAfter = (
  { cadence }: PeriodMoney,
  date: CalendarDay,
  month: string,
) => periodsStartingIn(cadence, month).filter((start) => start > date);

/** What is in periods past the end of `month`. */
const pastMonth = ({ later }: PeriodMoney, month: string) =>
  sum(
    [...later]
      .filter(([start]) => calendarDayMonth(start) > month)
      .map(([, cents]) => cents),
  );

// The same on every call for an amount and a month, and asked for on every
// deposit. Kept by cadence, so it goes when the replay's cadences do.
const BUFFERS = new WeakMap<Cadence, Map<string, number>>();

/** What `month` puts by for a later one with more periods (the buffer). */
function bufferCents({ amount, cadence }: PeriodMoney, month: string): number {
  const buffers = BUFFERS.get(cadence) ?? new Map<string, number>();
  BUFFERS.set(cadence, buffers);
  const key = `${month} ${String(amount)}`;
  const kept = buffers.get(key);
  if (kept !== undefined) return kept;
  const next = shiftIsoMonth(month, 1);
  const cents = proratedSetAsideCents(cadence, amount, next);
  buffers.set(key, cents);
  return cents;
}

/**
 * Brings later periods down to a lower amount, as the next one begins. What
 * they had past it goes to periods after `date` that are short, soonest first.
 */
export function spreadLowered(money: PeriodMoney, date: CalendarDay) {
  if (!money.isLowered) return;
  money.isLowered = false;
  money.paidAmount = Math.min(money.paidAmount, money.amount);
  let past = 0;
  for (const [start, cents] of money.later) {
    past += Math.max(0, cents - money.amount);
    money.later.set(start, Math.min(cents, money.amount));
  }
  fillLater(money, date, past);
}

/** The periods as they will be once a lower amount reaches the later ones. */
function onceSpread(money: PeriodMoney, date: CalendarDay): PeriodMoney {
  if (!money.isLowered) return money;
  const spread = { ...money, later: new Map(money.later) };
  spreadLowered(spread, date);
  return spread;
}

/** What later periods still need through `month`, with its buffer. */
function laterRoom(money: PeriodMoney, date: CalendarDay, month: string) {
  let room = Math.max(0, bufferCents(money, month) - pastMonth(money, month));
  for (
    let each = calendarDayMonth(date);
    each <= month;
    each = shiftIsoMonth(each, 1)
  )
    for (const start of startsAfter(money, date, each))
      room += Math.max(0, money.amount - (money.later.get(start) ?? 0));
  return room;
}

/** The buffer `month` puts by, at the amount money has come in for. */
export const paidBufferCents = (money: PeriodMoney, month: string): number =>
  bufferCents({ ...money, amount: money.paidAmount }, month);

/** What next month was already given: all past this month and its buffer. */
export function aheadCents(given: PeriodMoney, date: CalendarDay): number {
  // As the room for it is worked out (`periodRooms`), or it could never fill.
  const money = onceSpread(given, date);
  const month = calendarDayMonth(date);
  return Math.max(0, pastMonth(money, month) - paidBufferCents(money, month));
}

/** What next month needs in all, whatever it was given. */
export const nextMonthNeedCents = (money: PeriodMoney, date: CalendarDay) =>
  periodRooms({ ...money, later: new Map() }, date).ahead;

/**
 * Notes how much of a raise money that came in has paid for (`paidAmount`). A
 * lower amount reduces it only once it applies (`spreadLowered`), so putting
 * the old one back before then isn't a raise.
 */
export function notePaid(money: PeriodMoney, date: CalendarDay) {
  const { filled, hasMoreThanAmount = false } = currentPeriod(money);
  const paid = !hasMoreThanAmount
    ? filled
    : periodRooms(money, date).now === 0
      ? money.amount
      : 0;
  money.paidAmount = Math.max(money.paidAmount, Math.min(money.amount, paid));
}

/** What this month's earlier periods still need, at most `limit`. */
export const earlierRoom = (money: PeriodMoney, limit = Infinity) =>
  Math.min(
    limit,
    sum(money.begun.slice(0, -1).map((period) => missing(money, period))),
  );

/**
 * What the Budget may still collect for this month, and for the next.
 * `earlierLimit` is the most that may go to periods that ended, which its
 * carryover cap bounds.
 */
export function periodRooms(
  given: PeriodMoney,
  date: CalendarDay,
  earlierLimit = Infinity,
) {
  const money = onceSpread(given, date);
  const month = calendarDayMonth(date);
  const later = laterRoom(money, date, month);
  const through = laterRoom(money, date, shiftIsoMonth(month, 1));
  return {
    ahead: Math.max(0, through - later),
    /** The part of `now` that isn't for the periods already begun. */
    later,
    now:
      later +
      earlierRoom(money, earlierLimit) +
      missing(money, currentPeriod(money)),
  };
}

/**
 * How many months ahead money is spread over periods. No figure depends on how
 * money past next month is spread, so what is past this waits in the last
 * period until its month is close (`spreadLater`). Without a limit, a large sum kept at a few cents a period would fill thousands of them.
 */
const MONTHS_AHEAD = 12;

/**
 * Puts `cents` in later periods, each up to the amount, soonest first, and
 * whatever `MONTHS_AHEAD` can't hold in the last one.
 */
export function fillLater(
  money: PeriodMoney,
  date: CalendarDay,
  cents: number,
) {
  if (money.amount <= 0) return;
  const month = calendarDayMonth(date);
  // Far enough to reach a period of a stored Budget that repeats less often.
  const months = Math.max(MONTHS_AHEAD, money.cadence.every);
  let left = cents;
  let last: CalendarDay | undefined;
  for (let ahead = 0; left > 0 && ahead <= months; ahead += 1)
    for (const start of startsAfter(money, date, shiftIsoMonth(month, ahead))) {
      const has = money.later.get(start) ?? 0;
      const add = Math.min(left, Math.max(0, money.amount - has));
      if (add > 0) money.later.set(start, has + add);
      left -= add;
      last = start;
    }
  if (left > 0 && last !== undefined)
    money.later.set(last, (money.later.get(last) ?? 0) + left);
}

/**
 * Spreads what waits past a period's amount (`fillLater`) over the periods
 * after it, once its month is close. Those before it keep what they have.
 */
export function spreadLater(money: PeriodMoney, date: CalendarDay) {
  if (money.isLowered) return;
  const close = shiftIsoMonth(calendarDayMonth(date), 2);
  for (const [start, cents] of [...money.later]) {
    if (cents <= money.amount || calendarDayMonth(start) > close) continue;
    money.later.set(start, money.amount);
    fillLater(money, start, cents - money.amount);
  }
}

/** Puts `cents` in the periods, each up to its amount, soonest first. */
export function fillPeriods(
  money: PeriodMoney,
  date: CalendarDay,
  cents: number,
  earlierLimit = Infinity,
) {
  const current = currentPeriod(money);
  let left = cents;
  let earlier = Math.min(cents, earlierRoom(money, earlierLimit));
  for (const period of money.begun) {
    const most = period === current ? left : earlier;
    const add = Math.min(most, missing(money, period));
    period.filled += add;
    left -= add;
    earlier -= add;
  }
  fillLater(money, date, left);
}

/** Takes `cents` back out of later periods, the last first. */
export function takeFromLater(money: PeriodMoney, cents: number) {
  let left = cents;
  for (const start of [...money.later.keys()].sort().reverse()) {
    const has = money.later.get(start) ?? 0;
    const cut = Math.min(has, left);
    if (has > cut) money.later.set(start, has - cut);
    else money.later.delete(start);
    left -= cut;
  }
  return cents - left;
}
