/**
 * Random histories of a Budget, for the rules that must hold whatever
 * happened before a change (`amount-rules.ts`). Seeded, so a failure repeats.
 */
import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayNumber,
} from "@/lib/dates";
import {
  type Amount,
  CREATED,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";
import { periodContaining } from "@/lib/schedule";

export const REPEATS = ["monthly", "weekly", "2 weeks", "2 a month"] as const;
export type Repeat = (typeof REPEATS)[number];

/** A Budget's past, and the day its settings change next. */
export interface History {
  base: Required<Pick<Scenario, "changes" | "deposits" | "spending">> &
    Pick<Scenario, "first">;
  changesOn: CalendarDay;
  /** A lower amount to change to. */
  lower: number;
  /** Its settings until then. */
  now: Amount;
  seed: number;
}

export function addDays(day: CalendarDay, days: number): CalendarDay {
  return calendarDayFromNumber(calendarDayNumber(day) + days);
}

/** The same numbers on every run: a small linear congruential generator. */
export function makeRandom(seed: number) {
  let state = seed;
  return () => (state = (state * 48_271) % 2_147_483_647) / 2_147_483_647;
}

export function randomFrom(seed: number) {
  const next = makeRandom(seed * 7919 + 101);
  next();
  next();
  const int = (from: number, to: number) =>
    from + Math.floor(next() * (to - from + 1));
  return {
    chance: (odds: number) => next() < odds,
    int,
    pick: <T>(list: readonly [T, ...T[]]): T =>
      list[int(0, list.length - 1)] ?? list[0],
  };
}

export type Random = ReturnType<typeof randomFrom>;

/** `repeat` from a random day on or before `day`. */
function cadenceFrom(repeat: Repeat, day: CalendarDay, random: Random) {
  const start = addDays(day, -random.int(0, 6));
  if (repeat === "weekly") return weeksCadence(1, start, day);
  if (repeat === "2 weeks") return weeksCadence(2, start, day);
  if (repeat === "2 a month")
    return twiceMonthlyCadence(random.int(1, 13), random.int(14, 27), day);
  return undefined;
}

/** Whether a period or a month of `amount` begins on `day`. */
export function beginsOn({ cadence }: Amount, day: CalendarDay): boolean {
  return (
    day.endsWith("-01") ||
    (cadence !== undefined && periodContaining(cadence, day)?.start === day)
  );
}

/** One change to `now` on `day`: its amount, its days, its repeat or its cap. */
function changeOf(
  now: Amount,
  repeat: Repeat,
  day: CalendarDay,
  random: Random,
): Amount {
  const amount = random.int(3, 20) * 10;
  const cadence = cadenceFrom(repeat, day, random);
  const other = cadenceFrom(random.pick(REPEATS), day, random);
  return random.pick<Amount>([
    { ...now, amount },
    { ...now, amount },
    { ...now, cadence },
    { ...now, amount, cadence: other },
    { ...now, cap: random.pick([0, 50, 300, undefined]) },
  ]);
}

/** The history `seed` gives a Budget that first repeats as `repeat`. */
export function randomHistory(repeat: Repeat, seed: number): History {
  const random = randomFrom(seed);
  const { chance, int, pick } = random;
  const first: Amount = {
    amount: int(3, 20) * 10,
    cadence: cadenceFrom(repeat, CREATED, random),
    cap: pick([0, 50, 300, undefined]),
  };
  let last = int(2, 95);
  const changes: [CalendarDay, Amount][] = [];
  let now = first;
  const days = [int(2, 95), int(2, 95)]
    .filter((day) => day < last)
    .sort((a, b) => a - b);
  for (const each of new Set(days)) {
    if (!chance(0.5)) continue;
    const day = addDays(CREATED, each);
    now = changeOf(now, repeat, day, random);
    changes.push([day, now]);
  }
  // Half the changes come on the first day of a period or month.
  if (chance(0.5)) while (!beginsOn(now, addDays(CREATED, last))) last += 1;
  const changesOn = addDays(CREATED, last);
  const { amount } = now;
  return {
    base: {
      changes,
      deposits: Array.from({ length: int(0, 4) }, () => [
        addDays(CREATED, int(1, last - 1)),
        int(1, 20) * 50,
      ]),
      first,
      spending: Array.from({ length: int(0, 5) }, () => [
        chance(0.3) ? changesOn : addDays(CREATED, int(0, last)),
        int(1, 25) * 10,
      ]),
    },
    changesOn,
    lower: Math.round(pick([amount - 0.01, amount / 2, 10]) * 100) / 100,
    now,
    seed,
  };
}

/** `history` with `changes` after its own. */
export function withChanges(
  { base }: History,
  ...changes: [CalendarDay, Amount][]
): Scenario {
  return { ...base, changes: [...base.changes, ...changes] };
}

/** How many days after the change the next period begins. */
export function daysToNext({ changesOn, now: { cadence } }: History): number {
  let days = 1;
  for (; days < 32; days += 1) {
    const day = addDays(changesOn, days);
    const start =
      cadence === undefined
        ? `${day.slice(0, 7)}-01`
        : periodContaining(cadence, day)?.start;
    if (start === day) break;
  }
  return days;
}

/** `history` with money in and out on the day of the change and the next. */
export function busy(history: History, each: number): History {
  const { base, changesOn, now } = history;
  const next = addDays(changesOn, 1);
  return {
    ...history,
    base: {
      ...base,
      deposits: [...base.deposits, [each === 0 ? changesOn : next, 1000]],
      spending: [
        ...base.spending,
        [each === 0 ? next : changesOn, now.amount * 1.2],
      ],
    },
  };
}

/**
 * Whether the Budget's amount already came down in the period of the change.
 * Later periods then still have what they were given before (`isLowered`), so
 * raising the amount puts it back.
 */
export function isPutBack({ base, changesOn, now }: History): boolean {
  const start =
    now.cadence === undefined
      ? `${changesOn.slice(0, 7)}-01`
      : (periodContaining(now.cadence, changesOn)?.start ?? changesOn);
  const amounts = [
    { amount: base.first.amount, day: CREATED },
    ...base.changes.map(([day, { amount }]) => ({ amount, day })),
  ];
  return amounts.some(
    ({ amount, day }, index) =>
      day >= start && amount < (amounts[index - 1]?.amount ?? amount),
  );
}
