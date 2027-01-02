/**
 * More rules like those in `amount-rules.ts`: a lower amount never takes what a
 * Budget has now, and reaches its later periods as the next one begins (#1376).
 */
import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import {
  compare,
  differs,
  type Figures,
  isMore,
  isSame,
  lowered,
  type Rule,
} from "@/lib/goal-ledger-funding-tests/amount-rules-compare";
import { figuresOn } from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";
import {
  addDays,
  busy,
  daysToNext,
  withChanges,
} from "@/lib/goal-ledger-funding-tests/random-histories";

/** What it has and what others got: only how later money is split may differ. */
const moves = (before: Figures, after: Figures) =>
  differs({ ...before, ahead: 0 }, { ...after, ahead: 0 });

export const LOWERED_RULES: Record<string, Rule> = {
  "lowering moves nothing until the next period": (history) => {
    const { base, changesOn } = history;
    return compare(
      history,
      base,
      withChanges(history, [changesOn, lowered(history)]),
      [0, daysToNext(history) - 1],
      moves,
    );
  },
  "a deposit after lowering never leaves more than without it": (history) => {
    const { changesOn } = history;
    const paid = busy(history, 1);
    return compare(
      history,
      paid.base,
      withChanges(paid, [changesOn, lowered(history)]),
      [1],
      (before, after) => isMore(after.left, before.left),
    );
  },
  "with no cap, the next period adds up to the lower amount and gives nothing back":
    (history) => {
      const { changesOn, lower, now } = history;
      const uncapped = { ...now, cap: undefined };
      const same = withChanges(history, [changesOn, uncapped]);
      const change = withChanges(history, [
        changesOn,
        lowered(history, uncapped),
      ]);
      const next = daysToNext(history);
      const { left } = figuresOn(addDays(changesOn, next - 1), same);
      return compare(history, same, change, [next], (before, after) => {
        const adds = Math.min(lower, Math.max(0, before.left - left));
        return (
          !isSame(after.held, before.held) ||
          isMore(left + adds, after.left) ||
          isMore(after.left, left + lower)
        );
      });
    },
  "lowering and putting back within a period changes nothing": (history) => {
    const { base, changesOn, now } = history;
    const next = daysToNext(history);
    if (next === 1) return undefined;
    const paidOn = addDays(changesOn, 2);
    const deposits = [...base.deposits, [paidOn, 700] as const];
    return compare(
      history,
      { ...base, deposits },
      {
        ...withChanges(
          history,
          [changesOn, lowered(history)],
          [addDays(changesOn, 1), now],
        ),
        deposits,
      },
      [1, 2, next, next + 20],
      differs,
    );
  },
  "lowering and putting back around a small deposit moves no more than it": (
    history,
  ) => {
    const { base, changesOn, now } = history;
    const next = daysToNext(history);
    if (next <= 2) return undefined;
    // More can move if it pays part of an earlier raise, which counts in every
    // later period, but none of these histories has one that does.
    const small = 5;
    const deposits = [
      ...base.deposits,
      [addDays(changesOn, 1), small] as const,
    ];
    const isFar = (a: number, b: number) => isMore(Math.abs(a - b), small);
    return compare(
      history,
      { ...base, deposits },
      {
        ...withChanges(
          history,
          [changesOn, lowered(history)],
          [addDays(changesOn, 2), now],
        ),
        deposits,
      },
      [2, next, next + 20],
      (before, after) =>
        isFar(before.left, after.left) || isFar(before.held, after.held),
    );
  },
  "another repeat never lowers what is left and gives nothing back": (
    history,
  ) => {
    const { base, changesOn, lower, now } = history;
    for (const cadence of [
      undefined,
      weeksCadence(1, addDays(changesOn, -3), changesOn),
      weeksCadence(2, addDays(changesOn, -3), changesOn),
      twiceMonthlyCadence(4, 19, changesOn),
    ]) {
      const isMove =
        cadence?.unit === now.cadence?.unit &&
        cadence?.every === now.cadence?.every;
      if (isMove) continue;
      const broken = compare(
        history,
        base,
        withChanges(history, [changesOn, { ...now, amount: lower, cadence }]),
        [0],
        (before, after) =>
          isMore(before.left, after.left) || !isSame(before.held, after.held),
      );
      if (broken !== undefined) return broken;
    }
    return undefined;
  },
};
