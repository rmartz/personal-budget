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

describe("recommendTrade — the ledgers' own trades (#709)", () => {
  it.each(POSTURES)("%s buys what the ledgers call for", (posture) => {
    expect(trade({ ledgerTarget: 500, posture })).toBe(500);
  });

  it.each(POSTURES)("%s sells what the ledgers call for", (posture) => {
    expect(trade({ freeCash: -300, ledgerTarget: -300, posture })).toBe(-300);
  });

  it.each(POSTURES)(
    "%s buys less what was already invested this month",
    (posture) => {
      expect(
        trade({ alreadyInvestedThisMonth: 200, ledgerTarget: 500, posture }),
      ).toBe(300);
    },
  );

  it("never undoes a purchase made beyond the ledgers' buy", () => {
    expect(
      trade({
        alreadyInvestedThisMonth: 800,
        ledgerTarget: 500,
        posture: Conservative,
      }),
    ).toBe(0);
  });
});

describe("recommendTrade — Conservative", () => {
  it.each([
    [Aggressive, undefined],
    [Balanced, undefined],
    [Conservative, 300],
  ])("%s records %s of a lead scheduled to invest", (posture, kept) => {
    expect(
      breakdown({ margin: 400, posture, scheduledToInvest: 300 })
        .scheduledToInvest,
    ).toBe(kept);
  });

  it("sells what investments are ahead", () => {
    expect(trade({ margin: 400, posture: Conservative })).toBe(-400);
  });

  it("sells what is ahead on top of the ledgers' buy", () => {
    expect(
      trade({ ledgerTarget: 500, margin: 200, posture: Conservative }),
    ).toBe(300);
  });

  it("doesn't buy when investments are behind", () => {
    expect(trade({ margin: -400, posture: Conservative })).toBe(0);
  });

  it("sells nothing more once this month's sale covers the lead (#1210)", () => {
    expect(
      trade({
        alreadyInvestedThisMonth: -400,
        margin: 400,
        posture: Conservative,
      }),
    ).toBe(0);
  });

  it("sells only what is left of the lead after a partial sale", () => {
    expect(
      trade({
        alreadyInvestedThisMonth: -150,
        margin: 400,
        posture: Conservative,
      }),
    ).toBe(-250);
  });

  it("sells nothing more once the sale net of the ledgers' buy is made", () => {
    expect(
      trade({
        alreadyInvestedThisMonth: -300,
        ledgerTarget: 500,
        margin: 800,
        posture: Conservative,
      }),
    ).toBe(0);
  });

  it("clears once the lead is sold after an earlier buy", () => {
    // $300 bought and $150 sold earlier, then the $4,850 left of the lead.
    expect(
      trade({
        alreadyInvestedThisMonth: -4700,
        margin: 5000,
        posture: Conservative,
        soldThisMonth: 5000,
      }),
    ).toBe(0);
  });

  it("doesn't sell back what was bought beyond the ledgers", () => {
    expect(
      trade({
        alreadyInvestedThisMonth: 100,
        margin: 400,
        posture: Conservative,
      }),
    ).toBe(-400);
  });
});

describe("recommendTrade — Balanced", () => {
  it.each([
    ["ahead", 400],
    ["behind", -400],
  ])("holds when investments are %s", (_label, margin) => {
    expect(trade({ margin, posture: Balanced })).toBe(0);
  });
});

describe("recommendTrade — Aggressive", () => {
  it("holds when investments are ahead", () => {
    expect(trade({ margin: 400, posture: Aggressive })).toBe(0);
  });

  it("buys the shortfall when cash is left over", () => {
    expect(trade({ freeCash: 1000, margin: -400, posture: Aggressive })).toBe(
      400,
    );
  });

  it("buys no more than the cash left over", () => {
    // The production case that prompted #709.
    expect(
      trade({ freeCash: 5976.9, margin: -7007.23, posture: Aggressive }),
    ).toBe(5976.9);
  });

  it("counts the ledgers' buy against the cash left over", () => {
    expect(
      trade({
        freeCash: 700,
        ledgerTarget: 500,
        margin: -400,
        posture: Aggressive,
      }),
    ).toBe(700);
  });

  it("counts a purchase beyond the ledgers' buy toward the shortfall", () => {
    expect(
      trade({
        alreadyInvestedThisMonth: 300,
        margin: -400,
        posture: Aggressive,
      }),
    ).toBe(100);
  });

  it("says how far behind it is", () => {
    expect(breakdown({ margin: -400, posture: Aggressive }).behind).toBe(400);
  });
});

describe("recommendTrade — never leaves cash short", () => {
  it.each(POSTURES)("%s sells to cover a shortfall", (posture) => {
    expect(trade({ freeCash: -250, posture })).toBe(-250);
  });

  it.each(POSTURES)(
    "%s sells no more than the holdings are worth",
    (posture) => {
      expect(trade({ freeCash: -250, invested: 100, posture })).toBe(-100);
    },
  );

  it("buys only the cash left over when the ledgers ask for more", () => {
    expect(trade({ freeCash: 300, ledgerTarget: 500 })).toBe(300);
  });

  it.each([Balanced, Conservative])(
    "%s sells no more than the holdings are worth for the ledgers",
    (posture) => {
      expect(
        trade({ freeCash: -300, invested: 100, ledgerTarget: -300, posture }),
      ).toBe(-100);
    },
  );

  it("names the shortfall even when the holdings cap the sale", () => {
    expect(
      breakdown({ freeCash: -250, invested: 100, ledgerTarget: -100 }).rule,
    ).toBe("cashShortfall");
  });

  it("never sells a negative zero", () => {
    expect(Object.is(trade({ freeCash: -250, invested: 0 }), 0)).toBe(true);
  });

  it("names the rule that limited the trade", () => {
    expect(breakdown({ freeCash: -250 }).rule).toBe("cashShortfall");
  });

  it("keeps a larger sale the posture already makes", () => {
    expect(trade({ freeCash: -100, margin: 400, posture: Conservative })).toBe(
      -400,
    );
  });
});

describe("recommendTrade — Ledger money not invested (#1368)", () => {
  it.each(POSTURES)("%s sells less by what is behind", (posture) => {
    expect(
      breakdown({
        freeCash: -300,
        ledgerTarget: -500,
        margin: -200,
        posture,
      }),
    ).toMatchObject({ amount: -300, behind: 0, saleAlreadyInCash: 200 });
  });

  it.each([Balanced, Conservative])("%s keeps it apart", (posture) => {
    expect(breakdown({ margin: -400, posture }).notInvested).toBe(400);
  });

  it("counts no more than the cash left", () => {
    expect(breakdown({ freeCash: 300, margin: -400 }).notInvested).toBe(300);
  });

  it("counts only the cash the scheduled deposits leave", () => {
    expect(
      breakdown({ freeCash: 500, margin: -400, scheduledDeposits: 300 })
        .notInvested,
    ).toBe(200);
  });

  it("asks for nothing more once the smaller sale is recorded", () => {
    expect(
      breakdown({
        alreadyInvestedThisMonth: -300,
        ledgerTarget: -500,
        margin: -200,
      }),
    ).toMatchObject({ amount: 0, saleAlreadyInCash: 200 });
  });

  it("counts a sale the user made beyond the Ledgers'", () => {
    expect(breakdown({ alreadyInvestedThisMonth: -250 }).notInvested).toBe(250);
  });

  it("is absent when Aggressive buys all it can", () => {
    expect(
      breakdown({ freeCash: 300, margin: -400, posture: Aggressive })
        .notInvested,
    ).toBeUndefined();
  });

  it("sells what a cash shortfall needs of the Ledgers' sale", () => {
    expect(
      breakdown({ freeCash: -450, ledgerTarget: -500, margin: -200 }),
    ).toMatchObject({ amount: -450, behind: 150, saleAlreadyInCash: 50 });
  });
});

describe("recommendTrade — rules", () => {
  it.each([
    [Aggressive, { margin: -400 }, "aggressiveCatchUp"],
    [Conservative, { margin: 400 }, "conservativeAhead"],
    [Balanced, { margin: 400 }, "ledgersOnly"],
    [Aggressive, { margin: 400 }, "ledgersOnly"],
    [Conservative, { margin: -400 }, "ledgersOnly"],
  ] as const)("%s with %o follows %s", (posture, overrides, rule) => {
    expect(breakdown({ ...overrides, posture }).rule).toBe(rule);
  });

  it("trades nothing without ledgers", () => {
    expect(
      breakdown({ freeCash: -250, ledgerTarget: undefined }),
    ).toMatchObject({ amount: 0, rule: "noLedgers" });
  });
});
