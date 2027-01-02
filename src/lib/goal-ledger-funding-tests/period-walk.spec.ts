import { describe, expect, it } from "vitest";

import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayMonth,
  calendarDayNumber,
} from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import { makeRandom } from "@/lib/goal-ledger-funding-tests/random-histories";
import { type Cadence, dueDaysBetween } from "@/lib/schedule";

const FIRST = "2027-01-06";
const LAST = "2027-09-30";

/**
 * What is left on each day, worked out the simple way for a Budget that is
 * always fully funded: each period adds its amount to what the last one
 * left, at most the cap, and spending comes off.
 */
function walk(
  cadence: Cadence,
  capCents: number,
  spentOn: ReadonlyMap<string, number>,
) {
  const starts = new Set(dueDaysBetween(cadence, FIRST, LAST));
  const left = new Map<string, number>();
  let cents = 0;
  for (let n = calendarDayNumber(FIRST); n <= calendarDayNumber(LAST); n += 1) {
    const day = calendarDayFromNumber(n);
    if (day === FIRST) cents = 10_000;
    else if (starts.has(day)) cents = Math.min(cents, capCents) + 10_000;
    cents -= spentOn.get(day) ?? 0;
    left.set(day, cents);
  }
  return left;
}

/**
 * What is left on each day for a Budget that is often short. A deposit fills
 * the current period up to its amount, and the rest waits for later ones. What
 * is past the cap as a period starts fills that one, then later ones.
 */
function walkShort(
  cadence: Cadence,
  capCents: number,
  spentOn: ReadonlyMap<string, number>,
  paidOn: ReadonlyMap<string, number>,
) {
  const starts = new Set(dueDaysBetween(cadence, FIRST, LAST));
  const left = new Map<string, number>();
  let cents = 0;
  let filled = 0;
  let waiting = 0;
  const fill = (from: number) => {
    const add = Math.min(from, 10_000 - filled);
    filled += add;
    cents += add;
    return from - add;
  };
  for (let n = calendarDayNumber(FIRST); n <= calendarDayNumber(LAST); n += 1) {
    const day = calendarDayFromNumber(n);
    if (day !== FIRST && starts.has(day)) {
      const past = Math.max(0, cents - capCents);
      cents -= past;
      filled = 0;
      waiting = fill(waiting);
      waiting += fill(past);
    }
    waiting += fill(paidOn.get(day) ?? 0);
    cents -= spentOn.get(day) ?? 0;
    left.set(day, cents);
  }
  return left;
}

/** `count` random amounts of `most` cents or less, by the day they are on. */
function randomDays(random: () => number, count: number, most: number) {
  const first = calendarDayNumber(FIRST);
  const days = calendarDayNumber(LAST) - first;
  const byDay = new Map<CalendarDay, number>();
  for (let each = 0; each < count; each += 1) {
    const day = calendarDayFromNumber(first + Math.floor(random() * days));
    const cents = Math.floor(random() * most) + 1;
    byDay.set(day, (byDay.get(day) ?? 0) + cents);
  }
  return byDay;
}

const CADENCES: Record<string, Cadence> = {
  "every 2 weeks": { anchorOn: "2026-12-30", every: 2, unit: "week" },
  "twice a month": {
    anchorOn: "2027-01-01",
    every: 1,
    secondDay: 15,
    unit: "twiceMonthly",
  },
  weekly: { anchorOn: "2027-01-02", every: 1, unit: "week" },
};

describe("computeLedgerGoalFunding — left this period, day by day (#1307)", () => {
  it.each(
    Object.keys(CADENCES).flatMap((name) =>
      [undefined, 0, 45].map((cap) => [name, cap] as const),
    ),
  )("%s with a cap of %s matches a period-by-period walk", (name, cap) => {
    const cadence = CADENCES[name];
    if (cadence === undefined) throw new Error("No such cadence");
    const budget: BudgetLedgerSavingsGoal = makeGoal({
      id: "food",
      refills: true,
      createdAt: FIRST,
      cadence,
      periodAmount: 100,
      targetAmount: cap,
    });
    const random = makeRandom(7);
    const spentOn = new Map<string, number>();
    const spending = Array.from({ length: 90 }, () => {
      const day = calendarDayFromNumber(
        calendarDayNumber(FIRST) +
          Math.floor(
            random() * (calendarDayNumber(LAST) - calendarDayNumber(FIRST)),
          ),
      );
      const cents = Math.floor(random() * 6000) + 1;
      spentOn.set(day, (spentOn.get(day) ?? 0) + cents);
      return makeGoalPurchase("food", day, cents / 100);
    });
    const transactions = [makeDeposit(FIRST, 1_000_000), ...spending];
    for (let month = 2; month <= 9; month += 1)
      transactions.push(
        makeDeposit(`2027-${String(month).padStart(2, "0")}-01`, 5000),
      );
    const expected = walk(
      cadence,
      cap === undefined ? Infinity : cap * 100,
      spentOn,
    );
    // Every third day: with 7-day weeks, each weekday still gets its turn.
    const sampled = [...expected].filter((_day, index) => index % 3 === 0);
    const actual = sampled.map(([day]) => {
      const { periods } = computeLedgerGoalFunding(
        [budget],
        transactions.filter((tx) => tx.date <= day),
        undefined,
        calendarDayMonth(day),
        day,
      );
      return [day, Math.round((periods["food"]?.availableAmount ?? NaN) * 100)];
    });
    expect(actual).toEqual(sampled);
  });

  it.each(
    Object.entries(CADENCES).flatMap(([name, cadence]) =>
      [undefined, 0, 50].map((cap) => ({ cadence, cap, name })),
    ),
  )(
    "$name with a cap of $cap matches one that is often short (#1453)",
    ({ cadence, cap, name }) => {
      const budget: BudgetLedgerSavingsGoal = makeGoal({
        id: "food",
        refills: true,
        createdAt: FIRST,
        cadence,
        periodAmount: 100,
        targetAmount: cap,
      });
      const random = makeRandom(11);
      const perMonth = name === "weekly" ? 4 : 2;
      const spentOn = randomDays(random, 9 * perMonth, 18_000);
      // Small enough that what is past the cap always has a short period to
      // fill: the rest would leave the Budget, which the walk doesn't count.
      const paidOn = randomDays(random, 9 * perMonth, 9000);
      const transactions = [
        ...[...paidOn].map(([day, cents]) => makeDeposit(day, cents / 100)),
        ...[...spentOn].map(([day, cents]) =>
          makeGoalPurchase("food", day, cents / 100),
        ),
      ];
      const expected = walkShort(
        cadence,
        cap === undefined ? Infinity : cap * 100,
        spentOn,
        paidOn,
      );
      const sampled = [...expected]
        .filter((_day, index) => index % 3 === 0)
        .map(([day, cents]) => [day, cents, 0] as const);
      const actual = sampled.map(([day]) => {
        const { periods, unassigned } = computeLedgerGoalFunding(
          [budget],
          transactions.filter((tx) => tx.date <= day),
          undefined,
          calendarDayMonth(day),
          day,
        );
        const left = periods["food"]?.availableAmount ?? NaN;
        return [day, Math.round(left * 100), unassigned];
      });
      expect(actual).toEqual(sampled);
    },
  );
});
