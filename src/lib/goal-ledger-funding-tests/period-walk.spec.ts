import { describe, expect, it } from "vitest";

import {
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
import { type Cadence, dueDaysBetween } from "@/lib/schedule";

const FIRST = "2027-01-06";
const LAST = "2027-09-30";

/** The same spending on every run: a small linear congruential generator. */
function makeRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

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
});
