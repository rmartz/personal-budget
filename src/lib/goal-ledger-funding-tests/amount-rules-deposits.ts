/**
 * More rules like those in `amount-rules.ts` (#1376): what a deposit pays for
 * and what a lower amount gives back.
 */
import { calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import {
  compare,
  isMore,
  isSame,
  lowered,
  type Rule,
} from "@/lib/goal-ledger-funding-tests/amount-rules-compare";
import type { Scenario } from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";
import {
  addDays,
  beginsOn,
  withChanges,
} from "@/lib/goal-ledger-funding-tests/random-histories";
import { periodsStartingIn } from "@/lib/schedule";
import { proratedSetAsideCents } from "@/lib/schedule/funding";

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
  "lowering keeps just what the new amount needs, as far as the Budget has it, unless it had spent ahead":
    (history) => {
      const { base, changesOn, lower, now } = history;
      const { cadence } = now;
      const month = changesOn.slice(0, 7);
      const starts = (each: string) =>
        cadence === undefined ? 1 : periodsStartingIn(cadence, each).length;
      const bufferOf = (each: string) =>
        cadence === undefined
          ? 0
          : proratedSetAsideCents(
              cadence,
              Math.round(lower * 100),
              shiftIsoMonth(each, 1),
            ) / 100;
      const next = shiftIsoMonth(month, 1);
      const later =
        cadence === undefined
          ? 0
          : periodsStartingIn(cadence, month).filter((day) => day > changesOn)
              .length;
      const nextNeeds = starts(next) * lower + bufferOf(next) - bufferOf(month);
      return compare(
        history,
        base,
        withChanges(history, [changesOn, lowered(history)]),
        [0],
        (before, after) => {
          if (before.left < 0) return false;
          const needs =
            later * lower + bufferOf(month) + Math.min(before.ahead, nextNeeds);
          const kept = after.held - after.left;
          // All it had for later, and what this period no longer has.
          const most = before.held - after.left;
          return isMore(kept, needs) || isMore(Math.min(needs, most), kept);
        },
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
  "a deposit after its cap is lowered never carries over more than the cap": (
    history,
  ) => {
    const { changesOn, now } = history;
    // All of what the period may use is spent before the change.
    const spending = [
      ...history.base.spending,
      [changesOn, now.amount] as const,
    ];
    const base = { ...history.base, spending };
    for (const cap of [0, 20])
      for (const amount of [now.amount, now.amount + 40])
        for (const each of [0, 1, 6]) {
          const deposit = [addDays(changesOn, each), 1000] as const;
          const broken = compare(
            history,
            base,
            {
              ...withChanges(history, [changesOn, { ...now, amount, cap }]),
              spending,
              deposits: [...base.deposits, deposit],
            },
            [each],
            (_, after) => isMore(after.carriedOver, cap),
          );
          if (broken !== undefined) return `cap ${String(cap)}, ${broken}`;
        }
    return undefined;
  },
  "lowering its amount after its cap takes at most the cut a period": (
    history,
  ) => {
    const { base, changesOn, lower, now } = history;
    const next = addDays(changesOn, 1);
    const paidOn = addDays(changesOn, 2);
    // This month's deposits also pay for its earlier periods, and the first
    // of them may have begun last month.
    const begun =
      now.cadence === undefined
        ? 1
        : periodsStartingIn(now.cadence, calendarDayMonth(paidOn)).filter(
            (start) => start <= paidOn,
          ).length + 1;
    const cut = begun * (now.amount - lower);
    const capped = { ...now, cap: Math.min(now.cap ?? Infinity, 20) };
    const money = {
      deposits: [...base.deposits, [paidOn, 5000] as const],
      // What it carried over pays for some of this.
      spending: [...base.spending, [changesOn, now.amount * 1.2] as const],
    };
    return compare(
      history,
      { ...withChanges(history, [changesOn, capped]), ...money },
      {
        ...withChanges(
          history,
          [changesOn, capped],
          [next, { ...capped, amount: lower }],
        ),
        ...money,
      },
      [2],
      (before, after) =>
        isMore(after.left, before.left) ||
        isMore(before.left - cut, after.left),
    );
  },
  "lowering its amount after its cap never leaves more than both at once": (
    history,
  ) => {
    const { base, changesOn, lower, now } = history;
    const next = addDays(changesOn, 1);
    // A period that begins between the two would tell them apart.
    if (beginsOn(now, next) || beginsOn(now, addDays(changesOn, 2)))
      return undefined;
    const capped = { ...now, cap: Math.min(now.cap ?? Infinity, 20) };
    const both = { ...capped, amount: lower };
    const money = {
      deposits: [...base.deposits, [addDays(changesOn, 2), 5000] as const],
      spending: [...base.spending, [changesOn, now.amount * 1.2] as const],
    };
    return compare(
      history,
      { ...withChanges(history, [next, both]), ...money },
      { ...withChanges(history, [changesOn, capped], [next, both]), ...money },
      [2],
      (before, after) => isMore(after.left, before.left),
    );
  },
};
