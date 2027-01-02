/**
 * More rules like those in `amount-rules.ts` (#1376): what a deposit pays
 * for, and what undoing a raise leaves.
 */
import {
  compare,
  isMore,
  isSame,
  type Rule,
} from "@/lib/goal-ledger-funding-tests/amount-rules-compare";
import type { Scenario } from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";
import {
  addDays,
  beginsOn,
  isPutBack,
  withChanges,
} from "@/lib/goal-ledger-funding-tests/random-histories";

export const DEPOSIT_RULES: Record<string, Rule> = {
  "raising and lowering again with nothing paid is the same as only lowering": (
    history,
  ) => {
    const { changesOn, now } = history;
    const next = addDays(changesOn, 1);
    for (const amount of [history.now.amount, history.lower])
      for (const raise of [40, 900]) {
        const broken = compare(
          history,
          withChanges(history, [next, { ...now, amount }]),
          withChanges(
            history,
            [changesOn, { ...now, amount: now.amount + raise }],
            [next, { ...now, amount }],
          ),
          [1, 20, 40],
          (before, after) =>
            !isSame(before.left, after.left) ||
            !isSame(before.held, after.held) ||
            !isSame(before.ahead, after.ahead),
        );
        if (broken !== undefined) return broken;
      }
    return undefined;
  },
  "a cent after a raise adds a cent": (history) => {
    const { base, changesOn, now } = history;
    if (isPutBack(history)) return undefined;
    const raised = withChanges(history, [
      changesOn,
      { ...now, amount: now.amount + 40 },
    ]);
    const cent = [addDays(changesOn, 1), 0.01] as const;
    return compare(
      history,
      raised,
      { ...raised, deposits: [...base.deposits, cent] },
      [1, 7, 14, 35],
      (before, after) => !isSame(before.left, after.left),
    );
  },
  "a deposit never adds more than one period's amount to what is left": (
    history,
  ) => {
    const { base, changesOn, now } = history;
    return compare(
      history,
      base,
      { ...base, deposits: [...base.deposits, [changesOn, 9000]] },
      [0],
      (before, after) =>
        isMore(before.left, after.left) ||
        isMore(after.left, before.left + now.amount),
    );
  },
  "a second deposit on a day adds nothing to what is left": (history) => {
    const { base, changesOn } = history;
    const deposit = [changesOn, 9000] as const;
    const once = { ...base, deposits: [...base.deposits, deposit] };
    return compare(
      history,
      once,
      { ...once, deposits: [...once.deposits, deposit] },
      [0],
      (before, after) => !isSame(before.left, after.left),
    );
  },
  "a deposit never changes what it carried into its period": (history) => {
    const { base, changesOn } = history;
    return compare(
      history,
      base,
      { ...base, deposits: [...base.deposits, [changesOn, 9000]] },
      [0],
      (before, after) => !isSame(before.carriedIn, after.carriedIn),
    );
  },
  "a deposit after spending leaves what it does before in the same period, within its cap":
    (history) => {
      const { base, changesOn, now } = history;
      const next = addDays(changesOn, 1);
      // A period that begins between the two would tell them apart.
      if (beginsOn(now, next)) return undefined;
      for (const spent of [now.amount, now.amount * 2.5]) {
        const swapped = (first: string, second: string): Scenario => ({
          ...base,
          deposits: [...base.deposits, [first, 1000]],
          spending: [...base.spending, [second, spent]],
        });
        const broken = compare(
          history,
          swapped(changesOn, next),
          swapped(next, changesOn),
          [1],
          (before, after) =>
            !isSame(before.left, after.left) ||
            isMore(after.carriedOver, now.cap ?? Infinity),
        );
        if (broken !== undefined) return broken;
      }
      return undefined;
    },
};
