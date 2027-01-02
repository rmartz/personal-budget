import { describe, expect, it, vi } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import type * as PostureRecommendation from "@/lib/reconciliation/posture-recommendation";
import type * as PostureTrade from "@/lib/reconciliation/posture-trade";
import {
  type Habit,
  liveThrough,
} from "@/lib/reconciliation/reconciliation-result-tests/generated-months";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import type { TradeBreakdown } from "@/lib/reconciliation/trade-breakdown";
import { tradeSteps } from "@/lib/reconciliation/trade-steps";

// What `recommendTrade` planned for each breakdown before any cash limit. The
// breakdown doesn't store it, and `tradeSteps` works it out again to show it.
const engine = vi.hoisted(() => ({
  last: 0,
  planned: new WeakMap<object, number>(),
}));

vi.mock("@/lib/reconciliation/posture-trade", async (importOriginal) => {
  const actual = await importOriginal<typeof PostureTrade>();
  return {
    ...actual,
    postureTradeOf: (input: PostureTrade.PostureTradeInput) => {
      const chosen = actual.postureTradeOf(input);
      engine.last = chosen.amount;
      return chosen;
    },
  };
});

vi.mock(
  "@/lib/reconciliation/posture-recommendation",
  async (importOriginal) => {
    const actual = await importOriginal<typeof PostureRecommendation>();
    return {
      ...actual,
      recommendTrade: (
        input: PostureRecommendation.TradeRecommendationInput,
      ) => {
        const trade = actual.recommendTrade(input);
        engine.planned.set(trade, engine.last);
        return trade;
      },
    };
  },
);

const HABITS: Habit[] = ["forgetsToRecord", "ignores", "records"];

describe("tradeSteps — generated months (#1432)", () => {
  const trades = HABITS.flatMap((habit) =>
    Object.values(Posture).flatMap((posture) =>
      Array.from({ length: 60 }, (_, seed) =>
        liveThrough({ habit, market: 0.2, posture, seed }),
      ).flat(),
    ),
  ).flatMap(({ result }): TradeBreakdown[] =>
    result.trade === undefined ? [] : [result.trade],
  );

  it("covers a shortfall's sale of a buy that is already held", () => {
    expect(
      trades.some(
        ({ amount, buyAlreadyHeld, rule }) =>
          rule === "cashShortfall" &&
          amount < 0 &&
          buyAlreadyHeld !== undefined,
      ),
    ).toBe(true);
  });

  it("shows the planned trade that was worked out", () => {
    expect(
      trades.filter((trade) => {
        const planned = engine.planned.get(trade);
        return (
          planned === undefined ||
          dollarsToWholeCents(tradeSteps(trade)?.planned ?? NaN) !==
            dollarsToWholeCents(planned)
        );
      }),
    ).toEqual([]);
  });
});
