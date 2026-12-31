/**
 * More rules like those in `amount-rules.ts`: a lower carryover cap never takes
 * what a Budget has now, and applies when its next period begins (#1398).
 */
import {
  compare,
  type Figures,
  isMore,
  isSame,
  lowered,
  type Rule,
} from "@/lib/goal-ledger-funding-tests/amount-rules-compare";
import type { Amount } from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";
import {
  addDays,
  type History,
  withChanges,
} from "@/lib/goal-ledger-funding-tests/random-histories";
import { periodContaining } from "@/lib/schedule";

const differs = (before: Figures, after: Figures) =>
  !isSame(before.left, after.left) ||
  !isSame(before.held, after.held) ||
  !isSame(before.ahead, after.ahead) ||
  !isSame(before.carriedOver, after.carriedOver) ||
  !isSame(before.rent, after.rent) ||
  !isSame(before.trip, after.trip);

/** How many days after the change the next period begins. */
function daysToNext({ changesOn, now: { cadence } }: History): number {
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
function busy(history: History, each: number): History {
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

/** The first rule broken by `history`, or by it with money in and out. */
const forEach =
  (rule: (history: History, capped: Amount) => string | undefined): Rule =>
  (history) => {
    for (const each of [history, busy(history, 0), busy(history, 1)])
      for (const cap of [0, 20]) {
        const { now } = each;
        const capped = { ...now, cap: Math.min(now.cap ?? Infinity, cap) };
        const broken = rule(each, capped);
        if (broken !== undefined) return `cap ${String(cap)}, ${broken}`;
      }
    return undefined;
  };

export const CAP_RULES: Record<string, Rule> = {
  "lowering its cap changes nothing until the next period": forEach(
    (history, capped) => {
      const { base, changesOn } = history;
      const last = daysToNext(history) - 1;
      const changed = withChanges(history, [changesOn, capped]);
      return compare(history, base, changed, [0, last], differs);
    },
  ),
  "from the next period on, it carries over no more than its lower cap":
    forEach((history, capped) => {
      const { base, changesOn } = history;
      const next = daysToNext(history);
      return compare(
        history,
        base,
        withChanges(history, [changesOn, capped]),
        [next, next + 1, next + 20],
        (_, after) => isMore(after.carriedOver, capped.cap ?? 0),
      );
    }),
  "lowering its cap and putting it back within a period changes nothing":
    forEach((history, capped) => {
      const { base, changesOn, now } = history;
      const next = daysToNext(history);
      if (next === 1) return undefined;
      return compare(
        history,
        base,
        withChanges(history, [changesOn, capped], [addDays(changesOn, 1), now]),
        [1, next, next + 20],
        differs,
      );
    }),
  "lowering its amount after its cap does what it does alone, until the next period":
    forEach((history, capped) => {
      const { changesOn } = history;
      const next = daysToNext(history);
      if (next === 1) return undefined;
      const day = addDays(changesOn, 1);
      return compare(
        history,
        withChanges(history, [day, lowered(history)]),
        withChanges(
          history,
          [changesOn, capped],
          [day, lowered(history, capped)],
        ),
        [1, next - 1],
        differs,
      );
    }),
};
