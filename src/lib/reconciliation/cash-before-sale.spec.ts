import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import {
  recommendTrade,
  type TradeRecommendationInput,
} from "@/lib/reconciliation/posture-recommendation";

const { Aggressive, Balanced, Conservative } = Posture;
const POSTURES = [Aggressive, Balanced, Conservative];

function breakdown(overrides: Partial<TradeRecommendationInput>) {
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

const trade = (overrides: Partial<TradeRecommendationInput>) =>
  breakdown(overrides).amount;

describe("recommendTrade — cash before a sale (#1432)", () => {
  // The issue's $800 Rent with $500 of Ledger cash: $300 is called for.
  it.each([
    [5000, 0, 300],
    [100, -200, 100],
    [0, -300, undefined],
  ])(
    "sells only what $%d unallocated can't cover",
    (unallocated, amount, saleCovered) => {
      for (const posture of POSTURES) {
        expect(
          breakdown({
            freeCash: unallocated - 300,
            ledgerTarget: -300,
            posture,
          }),
        ).toMatchObject({ amount, ...(saleCovered && { saleCovered }) });
      }
    },
  );

  it("covers only what a smaller sale still calls for", () => {
    expect(breakdown({ ledgerTarget: -500, margin: -200 })).toMatchObject({
      amount: 0,
      saleAlreadyInCash: 200,
      saleCovered: 300,
    });
  });

  it("covers a sale with the gain Conservative sells first", () => {
    expect(
      breakdown({
        freeCash: -200,
        ledgerTarget: -300,
        margin: 400,
        posture: Conservative,
      }),
    ).toMatchObject({ ahead: 400, amount: -400, saleCovered: 300 });
  });

  it("covers what is left of a sale already made in part", () => {
    expect(
      breakdown({ alreadyInvestedThisMonth: -100, ledgerTarget: -300 }),
    ).toMatchObject({ amount: 0, saleCovered: 200 });
  });
});

describe("recommendTrade — investments kept from an earlier sale (#1432)", () => {
  const kept = { kept: 300, keptConfirmed: true, margin: 500 };

  it.each([
    [Aggressive, 0],
    [Balanced, 0],
    [Conservative, -200],
  ])("%s keeps them and trades only a gain beyond them", (posture, amount) => {
    expect(trade({ ...kept, posture })).toBe(amount);
  });

  it.each([Aggressive, Balanced])(
    "%s fills the next buy with them",
    (posture) => {
      expect(breakdown({ ...kept, ledgerTarget: 700, posture })).toMatchObject({
        amount: 400,
        buyAlreadyHeld: 300,
      });
    },
  );

  it("fills no buy until every Holding's value is entered", () => {
    expect(trade({ ...kept, keptConfirmed: false, ledgerTarget: 700 })).toBe(
      700,
    );
  });

  it("counts no more than the Holdings are still ahead", () => {
    expect(
      breakdown({ ...kept, ledgerTarget: 700, margin: 100 }),
    ).toMatchObject({ amount: 600, buyAlreadyHeld: 100 });
  });

  it("still sells them when cash is short", () => {
    expect(trade({ ...kept, freeCash: -250 })).toBe(-250);
  });
});
