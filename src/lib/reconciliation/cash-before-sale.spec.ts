import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import {
  recommendTrade,
  type TradeRecommendationInput,
} from "@/lib/reconciliation/posture-recommendation";
import { tradeSteps } from "@/lib/reconciliation/trade-steps";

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
  describe.each(POSTURES)("%s", (posture) => {
    it.each([
      [5000, 0, 300],
      [100, -200, 100],
      [0, -300, undefined],
    ])(
      "sells only what $%d unallocated can't cover",
      (unallocated, amount, saleCovered) => {
        const result = breakdown({
          freeCash: unallocated - 300,
          ledgerTarget: -300,
          posture,
        });
        expect([result.amount, result.saleCovered]).toEqual([
          amount,
          saleCovered,
        ]);
      },
    );
  });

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

  // A $400 gain is sold first, then whatever of the $300 cash can't cover.
  it.each([
    [4700, -400],
    [-200, -400],
    [-600, -600],
  ])(
    "has nothing left to sell once Conservative's sale with $%d is made",
    (freeCash, amount) => {
      const plan = {
        ledgerTarget: -300,
        margin: 400,
        posture: Conservative,
      };
      expect(trade({ ...plan, freeCash })).toBe(amount);
      expect(
        trade({
          ...plan,
          alreadyInvestedThisMonth: amount,
          freeCash: freeCash - amount,
        }),
      ).toBe(0);
    },
  );

  // $200 was bought before an expense turned the month to a sale.
  it("sells a gain only once after an earlier buy", () => {
    const plan = { ledgerTarget: -400, margin: 300, posture: Conservative };
    expect(trade({ ...plan, alreadyInvestedThisMonth: 200 })).toBe(-300);
    expect(
      trade({ ...plan, alreadyInvestedThisMonth: -100, soldThisMonth: 300 }),
    ).toBe(0);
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

  it("only says they may fill a buy until every Holding's value is entered", () => {
    const result = breakdown({
      ...kept,
      keptConfirmed: false,
      ledgerTarget: 700,
    });
    expect(result).toMatchObject({ amount: 700, buyMayBeHeld: 300 });
    expect(result.buyAlreadyHeld).toBeUndefined();
  });

  it("counts no more than the Holdings are still ahead", () => {
    expect(
      breakdown({ ...kept, ledgerTarget: 700, margin: 100 }),
    ).toMatchObject({ amount: 600, buyAlreadyHeld: 100 });
  });

  it("still sells them when cash is short", () => {
    expect(trade({ ...kept, freeCash: -250 })).toBe(-250);
  });

  // What a shortfall's sale leaves of them isn't said, whichever way it arises.
  it.each([
    ["no Ledger buy", {}],
    ["a buy they may fill", { ledgerTarget: 300 }],
  ])("says nothing of them when a cash shortfall sells with %s", (_, input) => {
    const result = breakdown({
      freeCash: -250,
      kept: 300,
      margin: 300,
      posture: Conservative,
      ...input,
    });
    expect([result.amount, result.buyMayBeHeld, result.kept]).toEqual([
      -250,
      undefined,
      undefined,
    ]);
  });

  // $600 comes out of a $700 gain, and $250 out of $200 and then the $300 kept.
  it.each([
    [600, { ledgerTarget: 700, margin: 1000 }, 300],
    [250, { margin: 500, scheduledDeposits: 200, scheduledToInvest: 200 }, 250],
  ])(
    "says what is kept only once a $%d shortfall's sale is recorded",
    (shortfall, input, kept) => {
      const month = { kept: 300, posture: Conservative, ...input };
      const before = breakdown({ ...month, freeCash: -shortfall });
      expect([before.amount, before.buyMayBeHeld, before.kept]).toEqual([
        -shortfall,
        undefined,
        undefined,
      ]);
      expect(
        breakdown({
          ...month,
          alreadyInvestedThisMonth: -shortfall,
          freeCash: 0,
        }),
      ).toMatchObject({ amount: 0, kept });
    },
  );

  // Only the cash differs from a month that plans the same trade.
  it.each([
    [300, -250, 0],
    [1000, -900, -700],
  ])(
    "plans the same beside a $%d lead when $%d of cash drops it (#1432)",
    (margin, freeCash, planned) => {
      expect(
        tradeSteps(
          breakdown({
            freeCash,
            kept: 300,
            keptConfirmed: true,
            ledgerTarget: 300,
            margin,
            posture: Conservative,
          }),
        ),
      ).toMatchObject({
        amount: freeCash,
        buyAlreadyHeld: -300,
        planned,
        plannedDropped: -planned + 0,
      });
    },
  );

  it.each([
    [true, { amount: -700, buyAlreadyHeld: 300 }],
    [false, { amount: -400, buyMayBeHeld: 300, kept: 300 }],
  ])(
    "still says they fill a buy when Conservative sells a gain (confirmed: %s)",
    (keptConfirmed, expected) => {
      expect(
        breakdown({
          kept: 300,
          keptConfirmed,
          ledgerTarget: 300,
          margin: 1000,
          posture: Conservative,
        }),
      ).toMatchObject(expected);
    },
  );

  it.each(POSTURES)(
    "still fills a buy after money moves between holdings under %s",
    (posture) => {
      expect(
        breakdown({
          kept: 300,
          keptConfirmed: true,
          ledgerTarget: 300,
          margin: 300,
          posture,
          soldThisMonth: 500,
        }),
      ).toMatchObject({ amount: 0, buyAlreadyHeld: 300 });
    },
  );
});
