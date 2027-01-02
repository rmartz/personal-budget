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

/** The period that is running: its money is left to spend, or already spent. */
export interface CurrentPeriod {
  start: CalendarDay;
  /** What it was given of its amount. */
  filled: number;
  /**
   * Set when another repeat left it with more than its amount, so what it has
   * says nothing about how much of a later raise was paid for (`notePaid`).
   */
  hasMoreThanAmount?: true;
}

export interface PeriodMoney {
  /** What each period may use. */
  amount: number;
  /**
   * How much of `amount` money has come in for: less only after a raise,
   * and more only while a lower amount waits (`spreadLowered`). The Budget's own leftover past its cap fills its periods only up to this, and
   * until then its buffer is the one it had.
   */
  paidAmount: number;
  /**
   * The carryover cap in force, or Infinity without one. A lower one waits for
   * the next period, since it never takes what the Budget has now.
   */
  cap: number;
  /**
   * Whether its amount came down in the current period. Later periods keep what
   * they were given until the next one begins (`spreadLowered`), so putting the
   * amount back before then changes nothing, unless a deposit came in between.
   */
  isLowered: boolean;
  cadence: Cadence;
  /** Periods that ended aren't kept: nothing that comes in later fills them. */
  current: CurrentPeriod;
  /** What each later period was already given, by its first day. */
  later: Map<CalendarDay, number>;
  /** What the Budget had spent when the current period began. */
  spentBefore: number;
  /** What it had spent when each recent day began, for a move to other days. */
  spentByDay: Map<CalendarDay, number>;
  /** What moves took from a month's buffer, so moving back takes no more. */
  bufferTaken: { cents: number; month: string };
}

/** What the Budget holds unspent, and all it has spent, in cents. */
export interface Holding {
  held: number;
  spent: number;
}

export const sum = (cents: Iterable<number>) =>
  [...cents].reduce((total, each) => total + each, 0);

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
    cadence,
    cap: 0,
    current: { filled: 0, start },
    isLowered: false,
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
  return money.current.filled - (spent - money.spentBefore);
}

/** Begins the period that starts by `date`, which ends the one before. */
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
  if (start !== undefined && start > money.current.start) {
    money.current = { filled: money.later.get(start) ?? 0, start };
    money.later.delete(start);
    money.spentBefore = spent;
  }
}
