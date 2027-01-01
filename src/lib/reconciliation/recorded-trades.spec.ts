import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import { recommendTrade } from "@/lib/reconciliation/posture-recommendation";
import { ledgerTradeOf } from "@/lib/reconciliation/posture-trade";

const POSTURES = [Posture.Aggressive, Posture.Balanced, Posture.Conservative];

describe("ledgerTradeOf — what was already traded (#1080)", () => {
  it("takes a recorded buy off a buy", () => {
    expect(ledgerTradeOf(500, 200)).toBe(300);
  });

  it("buys nothing once more than the buy was bought", () => {
    expect(ledgerTradeOf(500, 800)).toBe(0);
  });

  it("takes a recorded sale off a sale", () => {
    expect(ledgerTradeOf(-500, -200)).toBe(-300);
  });

  it("sells nothing once more than the sale was sold", () => {
    expect(ledgerTradeOf(-500, -800)).toBe(0);
  });

  it("never adds a recorded sale to a buy", () => {
    expect(ledgerTradeOf(500, -200)).toBe(500);
  });

  it("never adds a recorded buy to a sale", () => {
    expect(ledgerTradeOf(-500, 200)).toBe(-500);
  });

  it("trades nothing the ledgers don't call for, whatever was traded", () => {
    expect(ledgerTradeOf(0, -200)).toBe(0);
  });
});

describe("recommendTrade — a sale already made (#721)", () => {
  // The ledgers start with $1,000 invested and call for a $300 sale. The user
  // sells $300 and the holdings read $700, so the margin, holdings less the
  // ledgers' month-start invested less what was traded, is 700 − 1,000 + 300.
  it.each(POSTURES)("%s doesn't sell it again", (posture) => {
    const { amount } = recommendTrade({
      alreadyInvestedThisMonth: -300,
      freeCash: 5_000,
      invested: 700,
      ledgerTarget: -300,
      margin: 0,
      posture,
    });
    expect(amount).toBe(0);
  });

  it.each(POSTURES)("%s sells only what is left of the sale", (posture) => {
    const { amount } = recommendTrade({
      alreadyInvestedThisMonth: -100,
      freeCash: -200,
      invested: 900,
      ledgerTarget: -300,
      margin: 0,
      posture,
    });
    expect(amount).toBe(-200);
  });

  it("isn't counted as behind, so Aggressive doesn't buy it back", () => {
    const { amount } = recommendTrade({
      alreadyInvestedThisMonth: -300,
      freeCash: 5_000,
      invested: 700,
      ledgerTarget: -300,
      margin: 0,
      posture: Posture.Aggressive,
    });
    expect(amount).toBe(0);
  });
});
