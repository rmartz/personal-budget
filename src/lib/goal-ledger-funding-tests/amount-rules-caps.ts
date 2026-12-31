/**
 * More rules like those in `amount-rules.ts`: a lower carryover cap never takes
 * what a Budget has now, and applies when its next period begins (#1398).
 */
import {
  compare,
  differs,
  isMore,
  lowered,
  type Rule,
} from "@/lib/goal-ledger-funding-tests/amount-rules-compare";
import { eachMove } from "@/lib/goal-ledger-funding-tests/amount-rules-moves";
import {
  type Amount,
  figuresOn,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";
import {
  addDays,
  busy,
  daysToNext,
  type History,
  withChanges,
} from "@/lib/goal-ledger-funding-tests/random-histories";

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
  "a move that begins a period the day after its cap is lowered applies it":
    forEach((history, capped) => {
      const { base, changesOn } = history;
      if (daysToNext(history) === 1) return undefined;
      // A deposit can still bring back carried-over money spent before.
      if (figuresOn(changesOn, base).left < 0) return undefined;
      const day = addDays(changesOn, 1);
      return eachMove({ ...history, changesOn: day }, (cadence) =>
        compare(
          history,
          base,
          withChanges(
            history,
            [changesOn, capped],
            [day, { ...capped, cadence }],
          ),
          [1, 2],
          (_, after) => isMore(after.carriedOver, capped.cap ?? 0),
        ),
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
