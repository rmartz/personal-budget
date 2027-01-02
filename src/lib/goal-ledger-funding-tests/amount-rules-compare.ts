/** What the rules in `amount-rules*.ts` compare a Budget with and without a change by. */
import {
  type Amount,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";
import {
  addDays,
  type History,
} from "@/lib/goal-ledger-funding-tests/random-histories";

export type Figures = ReturnType<typeof figuresOn>;
export type Rule = (history: History) => string | undefined;

/** Amounts within this are the same: prorated money rounds to the cent. */
const CENTS = 0.021;
export const isMore = (a: number, b: number) => a > b + CENTS;
export const isSame = (a: number, b: number) => !isMore(a, b) && !isMore(b, a);

/** Compares the Budget with and without a change, some days after it. */
export function compare(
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
      return `+${String(days)}: left ${String(before.left)} -> ${String(after.left)}, held ${String(before.held)} -> ${String(after.held)}, carried in ${String(before.carriedIn)} -> ${String(after.carriedIn)}`;
  }
  return undefined;
}

export const lowered = (history: History, now = history.now): Amount => ({
  ...now,
  amount: history.lower,
});

/** Whether any figure of the Budget, or what others have, is not the same. */
export const differs = (before: Figures, after: Figures) =>
  !isSame(before.left, after.left) ||
  !isSame(before.held, after.held) ||
  !isSame(before.ahead, after.ahead) ||
  !isSame(before.carriedIn, after.carriedIn) ||
  !isSame(before.carriedOver, after.carriedOver) ||
  !isSame(before.rent, after.rent) ||
  !isSame(before.trip, after.trip);
