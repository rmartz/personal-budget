import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import {
  recommendTrade,
  type TradeBreakdown,
  type TradeRecommendationInput,
} from "@/lib/reconciliation/posture-recommendation";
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
      cash: 0,
      holdings: 0,
      ledgers: 500,
      posture: 0,
      postureUsed: Balanced,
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

  it("shows buying less for a cash shortfall as the cash step", () => {
    // Only $150 of cash is free for a $500 buy.
    expect(
      tradeSteps(tradeOf({ freeCash: 150, ledgerTarget: 500 })),
    ).toMatchObject({ amount: 150, cash: -350, ledgers: 500 });
  });

  it("shows a sale to cover a cash gap as the cash step", () => {
    expect(
      tradeSteps(tradeOf({ freeCash: -400, ledgerTarget: 0 })),
    ).toMatchObject({ amount: -400, cash: -400, ledgers: 0 });
  });

  it("shows a sale cut back to the holdings' worth as its own step", () => {
    // The ledgers call for an $800 sale, but the holdings are worth $500.
    expect(
      tradeSteps(tradeOf({ invested: 500, ledgerTarget: -800 })),
    ).toMatchObject({ amount: -500, cash: 0, holdings: 300, ledgers: -800 });
  });

  it("keeps the whole shortfall in the cash step when the holdings cap the sale", () => {
    // $900 short, but the holdings are worth $500.
    expect(
      tradeSteps(tradeOf({ freeCash: -900, invested: 500 })),
    ).toMatchObject({ amount: -500, cash: -900, holdings: 400 });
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
});
