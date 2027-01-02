import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import {
  recommendTrade,
  type TradeRecommendationInput,
} from "@/lib/reconciliation/posture-recommendation";
import type { TradeBreakdown } from "@/lib/reconciliation/trade-breakdown";
import { tradeSteps } from "@/lib/reconciliation/trade-steps";

const { Aggressive, Balanced, Conservative } = Posture;

function tradeOf(overrides: Partial<TradeRecommendationInput>) {
  return recommendTrade({
    alreadyInvestedThisMonth: 0,
    freeCash: 10_000,
    invested: 20_000,
    ledgerTarget: 0,
    margin: 0,
    posture: Balanced,
    ...overrides,
  });
}

describe("tradeSteps", () => {
  it("is the ledgers' buy alone when nothing else changes it", () => {
    expect(tradeSteps(tradeOf({ ledgerTarget: 500 }))).toEqual({
      alreadyInvested: 0,
      amount: 500,
      beyondFreeCash: 0,
      buyAlreadyHeld: 0,
      cashShortfall: 0,
      ledgers: 500,
      needed: 500,
      planned: 500,
      plannedDropped: 0,
      posture: 0,
      postureUsed: Balanced,
      saleAlreadyInCash: 0,
      saleCovered: 0,
    });
  });

  it("takes what is already in cash off a sale (#1368)", () => {
    expect(
      tradeSteps(tradeOf({ freeCash: -300, ledgerTarget: -500, margin: -200 })),
    ).toMatchObject({
      amount: -300,
      ledgers: -500,
      planned: -300,
      posture: 0,
      saleAlreadyInCash: 200,
    });
  });

  it("replays a month closed before #1368 with its whole sale", () => {
    const closed = {
      ...tradeOf({ freeCash: -500, ledgerTarget: -500 }),
      behind: 200,
      margin: -200,
    };
    expect(tradeSteps(closed)).toMatchObject({
      amount: -500,
      planned: -500,
      saleAlreadyInCash: 0,
    });
  });

  it("takes what cash covers off a sale (#1432)", () => {
    expect(
      tradeSteps(tradeOf({ freeCash: -200, ledgerTarget: -300 })),
    ).toMatchObject({
      amount: -200,
      ledgers: -300,
      planned: -200,
      posture: 0,
      saleCovered: 100,
    });
  });

  // A $300 gain sold, beside a buy before it or of another holding.
  it.each([
    [-300, 300],
    [-100, 100],
    [0, 0],
  ])(
    "shows sales net of buys when $%d was traded and a gain sold (#1432)",
    (alreadyInvestedThisMonth, netSold) => {
      expect(
        tradeSteps(
          tradeOf({
            alreadyInvestedThisMonth,
            ledgerTarget: -400,
            margin: 300,
            posture: Conservative,
            soldThisMonth: 300,
          }),
        ),
      ).toMatchObject({
        alreadyInvested: netSold,
        amount: 0,
        planned: 0,
        posture: -netSold + 0,
        saleCovered: 400,
      });
    },
  );

  it("takes what is already held off a buy (#1432)", () => {
    expect(
      tradeSteps(
        tradeOf({
          kept: 300,
          keptConfirmed: true,
          ledgerTarget: 500,
          margin: 300,
        }),
      ),
    ).toMatchObject({
      amount: 200,
      buyAlreadyHeld: -300,
      planned: 200,
      posture: 0,
    });
  });

  it("takes what was already invested off a buy", () => {
    expect(
      tradeSteps(tradeOf({ alreadyInvestedThisMonth: 200, ledgerTarget: 500 })),
    ).toMatchObject({ alreadyInvested: -200, amount: 300, ledgers: 500 });
  });

  it("shows a Conservative sale of what is ahead as the posture's step", () => {
    expect(
      tradeSteps(
        tradeOf({ ledgerTarget: 500, margin: 120, posture: Conservative }),
      ),
    ).toMatchObject({ amount: 380, ledgers: 500, posture: -120 });
  });

  it("shows an Aggressive catch-up as the posture's step", () => {
    expect(
      tradeSteps(
        tradeOf({ ledgerTarget: 0, margin: -300, posture: Aggressive }),
      ),
    ).toMatchObject({ amount: 300, ledgers: 0, posture: 300 });
  });

  it("has no limit when the planned trade goes ahead", () => {
    expect(tradeSteps(tradeOf({ ledgerTarget: 500 }))?.limit).toBeUndefined();
  });

  it("limits a buy to the free cash, which the plan doesn't change", () => {
    // Only $150 of cash is free for a $500 buy.
    expect(
      tradeSteps(tradeOf({ freeCash: 150, ledgerTarget: 500 })),
    ).toMatchObject({
      amount: 150,
      limit: { amount: 150, by: "freeCash" },
      planned: 500,
    });
  });

  it("limits a buy to the cash not scheduled for the Ledgers (#1359)", () => {
    // $2,000 is left over, and $1,500 of it is scheduled.
    expect(
      tradeSteps(
        tradeOf({ freeCash: 2000, ledgerTarget: 800, scheduledDeposits: 1500 }),
      ),
    ).toMatchObject({
      amount: 500,
      beyondFreeCash: -300,
      limit: { amount: 500, by: "scheduledDeposits" },
    });
  });

  it("limits a trade to the raw cash shortfall, the planned buy absorbed", () => {
    // $2,565 short before any trade, with a $600 buy planned.
    expect(
      tradeSteps(tradeOf({ freeCash: -2565, ledgerTarget: 600 })),
    ).toMatchObject({
      amount: -2565,
      limit: { amount: 2565, by: "cashShortfall" },
      planned: 600,
    });
  });

  it("limits a sale to the holdings' worth", () => {
    // The ledgers call for an $800 sale, but the holdings are worth $500.
    expect(
      tradeSteps(
        tradeOf({ freeCash: -800, invested: 500, ledgerTarget: -800 }),
      ),
    ).toMatchObject({
      amount: -500,
      limit: { amount: 500, by: "holdings" },
      planned: -800,
    });
  });

  it("keeps the shortfall with the holdings' worth when it caps a sale covering one", () => {
    // $900 short, but the holdings are worth $500.
    expect(
      tradeSteps(tradeOf({ freeCash: -900, invested: 500 }))?.limit,
    ).toEqual({ amount: 500, by: "holdings", shortfall: 900 });
  });

  it.each([
    ["a buy cut to the free cash", { freeCash: 150, ledgerTarget: 500 }],
    ["a buy turned into a sale", { freeCash: -2565, ledgerTarget: 600 }],
    [
      "a sale capped by the holdings",
      { freeCash: -800, invested: 500, ledgerTarget: -800 },
    ],
    ["a capped sale covering a shortfall", { freeCash: -900, invested: 500 }],
  ])(
    "adds up row by row to the needed trade for %s (#1213)",
    (_name, overrides) => {
      const steps = tradeSteps(tradeOf(overrides));
      expect(
        (steps?.planned ?? 0) +
          (steps?.plannedDropped ?? 0) +
          (steps?.cashShortfall ?? 0) +
          (steps?.beyondFreeCash ?? 0),
      ).toBe(steps?.needed);
    },
  );

  it.each([
    ["a buy cut to the free cash", { freeCash: 150, ledgerTarget: 500 }, 150],
    [
      "a sale capped by the holdings",
      { freeCash: -800, invested: 500, ledgerTarget: -800 },
      -500,
    ],
    [
      "a capped sale covering a shortfall",
      { freeCash: -900, invested: 500 },
      -500,
    ],
    ["a sale the holdings cover", { freeCash: -900 }, -900],
  ])(
    "trades the lesser of the needed trade and the holdings' worth for %s",
    (_name, overrides, amount) => {
      expect(tradeSteps(tradeOf(overrides))?.amount).toBe(amount);
    },
  );

  it("drops a planned buy for the cash shortfall", () => {
    // $2,565 short before any trade, with a $600 buy planned.
    expect(
      tradeSteps(tradeOf({ freeCash: -2565, ledgerTarget: 600 })),
    ).toMatchObject({
      beyondFreeCash: 0,
      cashShortfall: -2565,
      plannedDropped: -600,
    });
  });

  it("takes off what a buy goes beyond the free cash", () => {
    // Only $150 of cash is free for a $500 buy.
    expect(
      tradeSteps(tradeOf({ freeCash: 150, ledgerTarget: 500 })),
    ).toMatchObject({
      beyondFreeCash: -350,
      cashShortfall: 0,
      plannedDropped: 0,
    });
  });

  it("drops a smaller planned sale for the cash shortfall", () => {
    // Conservative plans to sell $120, but cash is $900 short.
    expect(
      tradeSteps(
        tradeOf({ freeCash: -900, margin: 120, posture: Conservative }),
      ),
    ).toMatchObject({ amount: -900, cashShortfall: -900, plannedDropped: 120 });
  });

  it("needs the whole shortfall sold, though the holdings cap the sale", () => {
    // $900 short, but the holdings are worth $500.
    expect(
      tradeSteps(tradeOf({ freeCash: -900, invested: 500 })),
    ).toMatchObject({ amount: -500, needed: -900 });
  });

  it("names a shortfall that alone sells every holding, whatever the rule", () => {
    // Conservative sells its $1,000 gain, capped at $500; cash is $900 short.
    const steps = tradeSteps(
      tradeOf({
        freeCash: -900,
        invested: 500,
        margin: 1000,
        posture: Conservative,
      }),
    );
    expect(steps).toMatchObject({
      limit: { amount: 500, by: "holdings" },
      sellsEveryHolding: { shortfall: 900, stillShort: 400 },
    });
  });

  it.each([
    [
      "the shortfall is smaller",
      { freeCash: -500, invested: 1000, ledgerTarget: -3000 },
    ],
    ["Balanced sells exactly the holdings", { freeCash: -500, invested: 500 }],
    [
      "Conservative sells exactly the holdings",
      { freeCash: -500, invested: 500, margin: 1000, posture: Conservative },
    ],
  ])("names no such shortfall when %s", (_name, overrides) => {
    expect(tradeSteps(tradeOf(overrides))?.sellsEveryHolding).toBeUndefined();
  });

  it("names the posture the trade was worked out under", () => {
    expect(
      tradeSteps(tradeOf({ ledgerTarget: 500, posture: Conservative }))
        ?.postureUsed,
    ).toBe(Conservative);
  });

  it("has nothing to split without ledgers", () => {
    expect(tradeSteps(tradeOf({ ledgerTarget: undefined }))).toBeUndefined();
  });

  it("has nothing to split for a month closed under a rule from before #709", () => {
    const old: TradeBreakdown = {
      ahead: 0,
      alreadyInvestedThisMonth: 0,
      amount: 200,
      cashGap: 0,
      ledgerTarget: 200,
      margin: 0,
      posture: Balanced,
      rule: "balancedBuy",
    };
    expect(tradeSteps(old)).toBeUndefined();
  });

  it("gives an empty holdings floor as zero, not −0", () => {
    const steps = tradeSteps(
      tradeOf({ freeCash: -800, invested: 0, ledgerTarget: -800 }),
    );
    expect(Object.is(steps?.limit?.amount, 0)).toBe(true);
  });
});
