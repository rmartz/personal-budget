/**
 * How much of a Budget's money is in each of its periods (#1307, #1376):
 * the one record behind what it has left, what it still collects and what it
 * gives back. A monthly Budget's period is its month. The rules are in
 * docs/schedule.md. All amounts are whole cents.
 */
import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayMonth,
  calendarDayNumber,
} from "@/lib/dates";
import { type Cadence, periodStartOn } from "@/lib/schedule";

/** A period that has begun: its money is left to spend, or already spent. */
export interface BegunPeriod {
  start: CalendarDay;
  /** What it was given of its amount, `settled` included. */
  filled: number;
  /**
   * What carried-over money past a lowered cap paid of it (#1398), which no
   * money came in for.
   */
  settled?: number;
  /** The lowest cap that settled it, which still applies when it is lowered. */
  settledCap?: number;
  /** The amount it had when it ended. The current one has the amount now. */
  amountAtEnd?: number;
}

/** What a Budget is changed to. `cap` is what it may carry over, if limited. */
export interface PeriodSettings {
  amount: number;
  cadence: Cadence;
  cap?: number;
}

export interface PeriodMoney {
  /** What each period may use. */
  amount: number;
  /**
   * How much of `amount` money has come in for: less only after a raise. The
   * Budget's own leftover past its cap fills its periods only up to this, and
   * until then its buffer is the one it had.
   */
  paidAmount: number;
  cadence: Cadence;
  /** The current period, and this month's before it, oldest first. */
  begun: BegunPeriod[];
  /** What each later period was already given, by its first day. */
  later: Map<CalendarDay, number>;
  /** What the Budget had spent when the current period began. */
  spentBefore: number;
  /** What it had spent when each recent day began, for a move to other days. */
  spentByDay: Map<CalendarDay, number>;
  /** What moves took from a month's buffer, so moving back takes no more. */
  bufferTaken: { cents: number; month: string };
}

export const sum = (cents: Iterable<number>) =>
  [...cents].reduce((total, each) => total + each, 0);

/** The current period. */
export function currentPeriod({ begun }: PeriodMoney): BegunPeriod {
  const current = begun.at(-1);
  if (current === undefined) throw new RangeError("No period has begun");
  return current;
}

/** A Budget with no money in any period yet, its period of `date` begun. */
export function emptyPeriods(
  cadence: Cadence,
  amount: number,
  date: CalendarDay,
  spent: number,
): PeriodMoney {
  const start = periodStartOn(cadence, date) ?? date;
  return {
    amount,
    paidAmount: amount,
    begun: [{ filled: 0, start }],
    cadence,
    later: new Map(),
    spentBefore: spent,
    spentByDay: new Map([[date, spent]]),
    bufferTaken: { cents: 0, month: calendarDayMonth(date) },
  };
}

/** What is in periods that haven't begun: it isn't left to spend yet. */
export function laterCents({ later }: PeriodMoney): number {
  return sum(later.values());
}

/** What the current period was given and hasn't spent, below zero past it. */
export function ownBalanceCents(money: PeriodMoney, spent: number): number {
  return currentPeriod(money).filled - (spent - money.spentBefore);
}

/** Begins the periods that start through `date`, which end the ones before. */
export function beginPeriods(
  money: PeriodMoney,
  date: CalendarDay,
  spent: number,
) {
  // The longest a period runs is a month.
  const recent = calendarDayFromNumber(calendarDayNumber(date) - 31);
  for (const day of money.spentByDay.keys())
    if (day < recent) money.spentByDay.delete(day);
  money.spentByDay.set(date, spent);
  const start = periodStartOn(money.cadence, date);
  const current = currentPeriod(money);
  if (start !== undefined && start > current.start) {
    current.amountAtEnd = money.amount;
    money.begun.push({ filled: money.later.get(start) ?? 0, start });
    money.later.delete(start);
    money.spentBefore = spent;
  }
  const month = calendarDayMonth(date);
  money.begun = money.begun.filter(
    (period, index) =>
      index === money.begun.length - 1 ||
      calendarDayMonth(period.start) === month,
  );
}
