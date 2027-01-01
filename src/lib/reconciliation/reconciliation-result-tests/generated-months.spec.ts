import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import {
  type Habit,
  type LivedMonth,
  liveThrough,
} from "@/lib/reconciliation/reconciliation-result-tests/generated-months";
import { toCents } from "@/lib/reconciliation/to-cents";

const { Aggressive, Balanced, Conservative } = Posture;
const HABITS: Habit[] = ["forgetsToRecord", "ignores", "records"];
const LIVES = 60;

interface FoundMonth extends LivedMonth {
  habit: Habit;
  index: number;
  posture: Posture;
  seed: number;
}

/** Every month of `LIVES` lives for each habit and posture. */
const livesWith = (market: number): FoundMonth[] =>
  HABITS.flatMap((habit) =>
    [Aggressive, Balanced, Conservative].flatMap((posture) =>
      Array.from({ length: LIVES }, (_, seed) =>
        liveThrough({ habit, market, posture, seed }).map((month, index) => ({
          ...month,
          habit,
          index,
          posture,
          seed,
        })),
      ).flat(),
    ),
  );

/** Where a month breaks a rule, with its figures, to find it by. */
const breaking = (
  months: FoundMonth[],
  breaks: (month: FoundMonth) => boolean,
) =>
  months.filter(breaks).map(({ result, ...where }) => ({
    ...where,
    trade: result.trade,
    unallocated: result.unallocatedCash,
  }));

describe("calculateReconciliation — generated months (#1432)", () => {
  const moving = livesWith(0.2);

  it("covers some sales, in full and in part, and some buys", () => {
    const trades = moving.map(({ result }) => result.trade);
    expect(
      trades.some((t) => t?.saleCovered !== undefined && t.amount === 0),
    ).toBe(true);
    expect(
      trades.some((t) => t?.saleCovered !== undefined && t.amount < 0),
    ).toBe(true);
    expect(trades.some((t) => t?.buyAlreadyHeld !== undefined)).toBe(true);
  });

  it("sells nothing but a Conservative gain while cash is unallocated", () => {
    expect(
      breaking(
        moving,
        ({ posture, result }) =>
          toCents(result.unallocatedCash) > 0 &&
          -result.recommendedInvestment >
            (posture === Conservative ? (result.trade?.ahead ?? 0) : 0),
      ),
    ).toEqual([]);
  });

  it("never takes unallocated cash below $0", () => {
    expect(
      breaking(moving, ({ result }) => toCents(result.unallocatedCash) < 0),
    ).toEqual([]);
  });

  it("leaves out a buy only where the Holdings cover what the Ledgers count", () => {
    expect(
      breaking(
        moving,
        ({ ledgersInvested, realHoldings, result }) =>
          result.trade?.buyAlreadyHeld !== undefined &&
          result.trade.rule !== "cashShortfall" &&
          realHoldings < ledgersInvested,
      ),
    ).toEqual([]);
  });

  it("never sells more for a deposit scheduled or raised", () => {
    expect(
      breaking(
        moving,
        ({ sales: { early, late, none, raised } }) =>
          early > none || late > none || raised > late,
      ),
    ).toEqual([]);
  });

  // Conservative keeps the part of a gain a deposit is to invest (#1359), which
  // depends on its day, so moving one can release that gain.
  it("sells the same on whichever day a deposit is scheduled, but for a gain", () => {
    expect(
      breaking(
        moving,
        ({ posture, sales: { early, late } }) =>
          posture !== Conservative && early !== late,
      ),
    ).toEqual([]);
  });

  it("finds no gain to sell in a market that never moves", () => {
    expect(
      breaking(livesWith(0), ({ result }) => (result.trade?.ahead ?? 0) > 0),
    ).toEqual([]);
  });
});
