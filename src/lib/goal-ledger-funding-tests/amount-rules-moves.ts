/**
 * Rules like those in `amount-rules.ts` for moving a Budget's days or changing
 * how it repeats (#1376).
 */
import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import type { CalendarDay } from "@/lib/dates";
import {
  compare,
  isMore,
  isSame,
  type Rule,
} from "@/lib/goal-ledger-funding-tests/amount-rules-compare";
import type {
  Amount,
  Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";
import {
  addDays,
  beginsOn,
  type History,
  withChanges,
} from "@/lib/goal-ledger-funding-tests/random-histories";
import { type Cadence, periodContaining } from "@/lib/schedule";

const BIG = 9000;

/** `cadence` on other days, each with a period that has begun by `on`. */
function movesOf(cadence: Cadence, on: CalendarDay): Cadence[] {
  if (cadence.unit === "twiceMonthly")
    return [15, 20, 26].map((day) => twiceMonthlyCadence(9, day, on));
  return [-5, -2, 0].map((days) =>
    weeksCadence(cadence.every === 2 ? 2 : 1, addDays(on, days), on),
  );
}

/** Checks each move that begins a period early; a monthly Budget has none. */
export function eachMove(
  { changesOn, now }: History,
  why: (cadence: Cadence, start: CalendarDay) => string | undefined,
): string | undefined {
  if (now.cadence === undefined) return undefined;
  const current = periodContaining(now.cadence, changesOn)?.start ?? changesOn;
  for (const cadence of movesOf(now.cadence, changesOn)) {
    const start = periodContaining(cadence, changesOn)?.start;
    if (start === undefined || start <= current) continue;
    const broken = why(cadence, start);
    if (broken !== undefined) return broken;
  }
  return undefined;
}

const spentSince = ({ base }: History, start: CalendarDay) =>
  base.spending
    .filter(([day]) => day >= start)
    .reduce((total, [, amount]) => total + amount, 0);

export const MOVE_RULES: Record<string, Rule> = {
  "a big deposit fills the period a move begins, less what was spent in it or ahead":
    (history) =>
      eachMove(history, (cadence, start) => {
        const { base, changesOn, now } = history;
        const moved = withChanges(history, [changesOn, { ...now, cadence }]);
        return compare(
          history,
          base,
          { ...moved, deposits: [...base.deposits, [changesOn, BIG]] },
          [0],
          (before, after) =>
            isMore(
              now.amount -
                spentSince(history, start) +
                Math.min(0, before.left),
              after.left,
            ),
        );
      }),
  "moving and lowering keeps what was left, up to the new amount, less what was spent since":
    (history) =>
      eachMove(history, (cadence, start) => {
        const { base, changesOn, lower, now } = history;
        const change = { ...now, amount: lower, cadence };
        return compare(
          history,
          base,
          withChanges(history, [changesOn, change]),
          [0],
          (before, after) =>
            before.left >= 0 &&
            isMore(
              Math.min(lower, before.left) - spentSince(history, start),
              after.left,
            ),
        );
      }),
  "with nothing spent and no cap, a deposit just before a move leaves what one just after it does":
    (history) =>
      eachMove(history, (cadence) => {
        const { base, changesOn, now } = history;
        const [before, after] = [addDays(changesOn, -1), addDays(changesOn, 1)];
        // A period or month that begins in between would tell them apart.
        if (
          [now, { ...now, cadence }].some((each) =>
            [changesOn, after].some((day) => beginsOn(each, day)),
          )
        )
          return undefined;
        // A cap would let go of what a deposit that comes first leaves over.
        const uncapped = (each: Amount) => ({ ...each, cap: undefined });
        const paidOn = (day: CalendarDay): Scenario => ({
          changes: [
            ...base.changes.map(([on, each]) => [on, uncapped(each)] as const),
            [changesOn, uncapped({ ...now, cadence })],
          ],
          deposits: [...base.deposits, [day, BIG]],
          first: uncapped(base.first),
        });
        return compare(
          history,
          paidOn(before),
          paidOn(after),
          [1],
          (a, b) => !isSame(a.left, b.left),
        );
      }),
  "changing how it repeats gives the current period what the Budget holds, up to its new amount, and never adds to spending ahead":
    (history) => {
      const { base, changesOn, now } = history;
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
        for (const amount of [now.amount / 2, now.amount, now.amount * 2]) {
          const change = { ...now, amount, cadence };
          const broken = compare(
            history,
            base,
            withChanges(history, [changesOn, change]),
            [0],
            (before, after) =>
              isMore(
                before.left < 0 ? before.left : Math.min(amount, before.held),
                after.left,
              ),
          );
          if (broken !== undefined) return broken;
        }
      }
      return undefined;
    },
};
