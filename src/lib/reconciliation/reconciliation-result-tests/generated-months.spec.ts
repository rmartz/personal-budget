import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import {
  type Habit,
  type Life,
  type LivedMonth,
  liveThrough,
} from "@/lib/reconciliation/reconciliation-result-tests/generated-months";
import { toCents } from "@/lib/reconciliation/to-cents";

const { Aggressive, Balanced, Conservative } = Posture;
const HABITS: Habit[] = ["forgetsToRecord", "ignores", "records"];
const LIVES = 40;

interface FoundMonth extends LivedMonth {
  habit: Habit;
  index: number;
  posture: Posture;
  seed: number;
}

/** Every month of `LIVES` lives for each habit and posture. */
const livesWith = (
  life: Pick<Life, "deposits" | "market" | "stillFrom">,
): FoundMonth[] =>
  HABITS.flatMap((habit) =>
    [Aggressive, Balanced, Conservative].flatMap((posture) =>
      Array.from({ length: LIVES }, (_, seed) =>
        liveThrough({ ...life, habit, posture, seed }).map((month, index) => ({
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
  const moving = livesWith({ market: 0.2 });
  const deposited = livesWith({ deposits: true, market: 0.2 });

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
        deposited,
        ({ sales }) =>
          sales === undefined ||
          sales.early > sales.none ||
          sales.late > sales.none ||
          sales.raised > sales.late,
      ),
    ).toEqual([]);
  });

  // Conservative keeps the part of a gain a deposit is to invest (#1359), which
  // depends on its day, so moving one can release that gain.
  it("sells the same on whichever day a deposit is scheduled, but for a gain", () => {
    expect(
      breaking(
        deposited,
        ({ posture, sales }) =>
          posture !== Conservative && sales?.early !== sales?.late,
      ),
    ).toEqual([]);
  });

  it("leaves nothing to trade once the month's trade is recorded", () => {
    expect(breaking(moving, ({ tradeLeft }) => tradeLeft !== 0)).toEqual([]);
  });

  // A buy can be left: a sale hides what was bought before it (#1222).
  it("sells nothing more once an unplanned expense's trade is recorded", () => {
    expect(
      breaking(moving, (month) => month.tradeLeftAfterExpense < 0),
    ).toEqual([]);
  });

  it("finds no gain to sell in a market that never moves", () => {
    expect(
      breaking(
        livesWith({ market: 0 }),
        ({ result }) => (result.trade?.ahead ?? 0) > 0,
      ),
    ).toEqual([]);
  });

  // Balances show the market's last move in month 4, and the trade then made
  // sells all of the gain but what a deposit was to invest.
  it("sells a gain only once", () => {
    const months = livesWith({ market: 0.2, stillFrom: 4 });
    expect(
      breaking(
        months,
        ({ habit, index, posture, result }) =>
          posture === Conservative &&
          habit === "records" &&
          index >= 4 &&
          (result.trade?.ahead ?? 0) >
            (months[months.findIndex((m) => m.result === result) - 1]?.result
              .trade?.scheduledToInvest ?? 0),
      ),
    ).toEqual([]);
  });
});
