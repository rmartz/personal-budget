/**
 * The rules a change to a Budget keeps, whatever happened before it (#1376,
 * docs/schedule.md, "The rules a Budget's money follows"). Each returns what broke it, if
 * anything did. A rule's exceptions are in its text and its check: no history
 * is left out.
 */
import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import { shiftIsoMonth } from "@/lib/dates";
import {
  type Amount,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";
import {
  addDays,
  beginsOn,
  type History,
  withChanges,
} from "@/lib/goal-ledger-funding-tests/random-histories";
import { periodContaining } from "@/lib/schedule";
import { proratedSetAsideCents } from "@/lib/schedule/funding";

type Figures = ReturnType<typeof figuresOn>;
type Rule = (history: History) => string | undefined;

/** Amounts within this are the same: prorated money rounds to the cent. */
const CENTS = 0.021;
const isMore = (a: number, b: number) => a > b + CENTS;
const isSame = (a: number, b: number) => !isMore(a, b) && !isMore(b, a);

/** Compares the Budget with and without a change, some days after it. */
function compare(
  { changesOn }: History,
  without: Scenario,
  changed: Scenario,
  daysAfter: readonly number[],
  isBroken: (before: Figures, after: Figures) => boolean,
): string | undefined {
  for (const days of daysAfter) {
    const day = addDays(changesOn, days);
    const before = figuresOn(day, without);
    const after = figuresOn(day, changed);
    if (isBroken(before, after))
      return `+${String(days)}: left ${String(before.left)} -> ${String(after.left)}, held ${String(before.held)} -> ${String(after.held)}`;
  }
  return undefined;
}

const lowered = (history: History, now = history.now): Amount => ({
  ...now,
  amount: history.lower,
});

/** Breaks "lowering" if it adds to what is left, or takes more than the cut. */
const lowersWrongly =
  ({ lower, now }: History) =>
  (before: Figures, after: Figures) =>
    isMore(after.left, before.left) ||
    isMore(before.left - (now.amount - lower), after.left) ||
    // Money the old amount paid for never turns into spending ahead.
    (before.left >= 0 && isMore(0, after.left)) ||
    // Spending ahead stays as it was.
    (before.left < 0 && !isSame(before.left, after.left));

const putBack = (history: History, extra: Scenario["deposits"] = []) => {
  const { changesOn, now } = history;
  const deposits = [...history.base.deposits, ...extra];
  return {
    changed: {
      ...withChanges(
        history,
        [changesOn, lowered(history)],
        [addDays(changesOn, 1), now],
      ),
      deposits,
    },
    without: { ...history.base, deposits },
  };
};

const AFTER = [0, 1, 7, 14, 20, 28, 35, 62] as const;

export const AMOUNT_RULES: Record<string, Rule> = {
  "a raise changes nothing until a deposit": (history) => {
    const { base, changesOn, now } = history;
    const raised = { ...now, amount: now.amount + 40 };
    return compare(
      history,
      base,
      withChanges(history, [changesOn, raised]),
      AFTER,
      (before, after) =>
        !isSame(before.left, after.left) || !isSame(before.held, after.held),
    );
  },
  "lowering never adds to what is left, takes at most the cut, and leaves spending ahead alone":
    (history) => {
      const { base, changesOn } = history;
      const change = withChanges(history, [changesOn, lowered(history)]);
      return compare(history, base, change, [0], lowersWrongly(history));
    },
  "the same when its cap is removed that day": (history) => {
    const { changesOn, now } = history;
    const uncapped = { ...now, cap: undefined };
    return compare(
      history,
      withChanges(history, [changesOn, uncapped]),
      withChanges(history, [changesOn, lowered(history, uncapped)]),
      [0],
      lowersWrongly(history),
    );
  },
  "lowering only the cap never adds to what is left": (history) => {
    const { base, changesOn, now } = history;
    const cap = now.cap === undefined ? 50 : now.cap / 2;
    return compare(
      history,
      base,
      withChanges(history, [changesOn, { ...now, cap }]),
      [0],
      (before, after) => isMore(after.left, before.left),
    );
  },
  "lowering and putting back adds nothing in the period it happens in": (
    history,
  ) => {
    const { changed, without } = putBack(history);
    // Later, a short Budget that kept its money for smaller periods may have
    // more than one that already used it.
    const days = [1, 2, 3, 4, 5, 6];
    const next = days.findIndex((day) =>
      beginsOn(history.now, addDays(history.changesOn, day)),
    );
    return compare(
      history,
      without,
      changed,
      next === -1 ? days : days.slice(0, Math.max(1, next)),
      (before, after) => isMore(after.left, before.left),
    );
  },
  "lowering, putting back and funding in full matches never changing, except that a period that ended in between keeps the lower amount":
    (history) => {
      const { changesOn, lower, now } = history;
      const full = [2, 20, 40, 62, 80].map(
        (days) => [addDays(changesOn, days), 9000] as const,
      );
      const { changed, without } = putBack(history, full);
      const cut = beginsOn(now, addDays(changesOn, 1)) ? now.amount - lower : 0;
      return compare(history, without, changed, [2, 10, 35, 90], (a, b) =>
        cut === 0
          ? !isSame(a.left, b.left)
          : isMore(b.left, a.left) || isMore(a.left - cut, b.left),
      );
    },
  "changing its days or how it repeats adds no money, clears no spending ahead a new period doesn't cover, and gives a period no more than its amount":
    (history) => {
      const { base, changesOn, now } = history;
      for (const cadence of [
        undefined,
        weeksCadence(1, addDays(changesOn, -3), changesOn),
        weeksCadence(2, addDays(changesOn, -3), changesOn),
        twiceMonthlyCadence(4, 19, changesOn),
      ]) {
        const change = withChanges(history, [changesOn, { ...now, cadence }]);
        const isMove =
          cadence?.unit === now.cadence?.unit &&
          cadence?.every === now.cadence?.every;
        const start = cadence && periodContaining(cadence, changesOn)?.start;
        const spentInNew = base.spending
          .filter(([day]) => isMove && start !== undefined && day >= start)
          .reduce((total, [, amount]) => total + amount, 0);
        const broken = compare(
          history,
          base,
          change,
          [0],
          (before, after) =>
            isMore(after.held, before.held) ||
            (before.held >= 0 && isMore(0, after.held)) ||
            isMore(
              after.left,
              Math.max(
                before.left,
                Math.min(before.left, 0) + now.amount,
                isMove ? -Infinity : before.left + now.amount,
              ),
            ) ||
            (isMove &&
              isMore(
                after.left,
                Math.max(before.left, now.amount - spentInNew),
              )),
        );
        if (broken !== undefined) return broken;
      }
      return undefined;
    },
  "moving its days brings no later month's money into this one, so spending ahead past this month's money stays":
    (history) => {
      const { changesOn, now } = history;
      const { cadence } = now;
      if (cadence === undefined) return undefined;
      const uncapped = { ...now, cap: undefined };
      const unmoved = withChanges(history, [changesOn, uncapped]);
      const month = changesOn.slice(0, 7);
      const daysLeft = Array.from({ length: 31 }, (_, each) => each).filter(
        (each) => addDays(changesOn, each).startsWith(month),
      );
      // What is left only rises, with nothing coming in, as a period begins.
      const daysBeginning = (amount: Amount) =>
        daysLeft.filter(
          (each) => each === 0 || beginsOn(amount, addDays(changesOn, each)),
        );
      // By its last day, the month has begun every period it pays for.
      // The buffer is there for a month with a period more.
      const most =
        Math.max(
          ...daysBeginning(now).map(
            (each) => figuresOn(addDays(changesOn, each), unmoved).left,
          ),
        ) +
        proratedSetAsideCents(
          cadence,
          now.amount * 100,
          shiftIsoMonth(month, 1),
        ) /
          100;
      const moves =
        cadence.unit === "week"
          ? [-5, -2, 0].map((each) =>
              weeksCadence(
                cadence.every === 2 ? 2 : 1,
                addDays(changesOn, each),
                changesOn,
              ),
            )
          : [15, 20, 26].map((day) => twiceMonthlyCadence(9, day, changesOn));
      for (const moved of moves) {
        const change = { ...uncapped, cadence: moved };
        const scenario = withChanges(history, [changesOn, change]);
        for (const each of daysBeginning(change)) {
          const { left } = figuresOn(addDays(changesOn, each), scenario);
          if (isMore(left, most))
            return `+${String(each)}: left ${String(left)}, at most ${String(most)}`;
        }
      }
      return undefined;
    },
  "changing how it repeats to a month that needs all it holds gives nothing back":
    (history) => {
      const { base, changesOn, now } = history;
      const uncapped = { ...now, cap: undefined };
      const held = figuresOn(
        changesOn,
        withChanges(history, [changesOn, uncapped]),
      ).held;
      if (held <= 0 || now.cadence === undefined) return undefined;
      // More than two months of it, so this month and the next need it all.
      const amount = Math.ceil(
        held +
          base.spending.reduce((total, [, each]) => total + each, 0) +
          now.amount,
      );
      return compare(
        history,
        withChanges(history, [changesOn, uncapped]),
        withChanges(history, [
          changesOn,
          { ...uncapped, amount, cadence: undefined },
        ]),
        [0],
        (before, after) => isMore(before.held, after.held),
      );
    },
  "no change moves the Ledger's total": (history) => {
    const { base, changesOn, now } = history;
    const changes: Amount[] = [
      lowered(history),
      { ...now, amount: now.amount + 40 },
      { ...now, cap: 0 },
      { ...now, cadence: weeksCadence(1, changesOn, changesOn) },
    ];
    for (const change of changes) {
      const broken = compare(
        history,
        base,
        withChanges(history, [changesOn, change]),
        [0, 30],
        (before, after) => Math.abs(before.total - after.total) > 0.005,
      );
      if (broken !== undefined) return broken;
    }
    return undefined;
  },
};
