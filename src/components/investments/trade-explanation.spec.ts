import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import { makeTradeBreakdown } from "@/lib/reconciliation/fixtures";

import { TRADE_EXPLANATION_COPY as COPY } from "./copy";
import { explainTrade } from "./trade-explanation";

const { Aggressive, Balanced, Conservative } = Posture;
const { outcome, rule } = COPY;

describe("explainTrade — what the ledgers ask", () => {
  it.each([
    ["a buy", 600, COPY.ledgersBuy("$600.00")],
    ["a sale", -250, COPY.ledgersSell("$250.00")],
    ["nothing", 0, COPY.ledgersNone],
  ])("starts with %s", (_label, ledgerTarget, expected) => {
    expect(explainTrade(makeTradeBreakdown({ ledgerTarget }))[0]).toBe(
      expected,
    );
  });

  it("says there was nothing to trade without ledgers", () => {
    expect(
      explainTrade(makeTradeBreakdown({ amount: 0, ledgerTarget: undefined })),
    ).toEqual([COPY.noLedgers]);
  });
});

describe("explainTrade — where investments stood", () => {
  it.each([
    ["ahead", 750, COPY.marginAhead("$750.00")],
    ["behind", -80, COPY.marginBehind("$80.00")],
    ["even", 0, COPY.marginEven],
  ])("says when they were %s", (_label, margin, expected) => {
    expect(explainTrade(makeTradeBreakdown({ margin }))[1]).toBe(expected);
  });

  it("mentions money already invested", () => {
    expect(
      explainTrade(makeTradeBreakdown({ alreadyInvestedThisMonth: 120 })),
    ).toContain(COPY.alreadyInvested("$120.00"));
  });

  it("leaves out money already invested when there is none", () => {
    expect(
      explainTrade(makeTradeBreakdown({ alreadyInvestedThisMonth: 0 })),
    ).toHaveLength(3);
  });
});

describe("explainTrade — Balanced", () => {
  it.each([
    [
      "a buy, less what is ahead",
      { amount: 330, ledgerTarget: 450, margin: 120 },
      rule.balancedBuy(outcome.buy("$330.00")),
    ],
    [
      "nothing to buy when investments are further ahead",
      { ahead: 150, amount: 0, ledgerTarget: 600, margin: 750 },
      rule.balancedBuy(outcome.hold),
    ],
    [
      "a sale, less what is behind",
      { amount: -200, ledgerTarget: -300, margin: -100 },
      rule.balancedSale(outcome.sell("$200.00")),
    ],
    [
      "no sale when further behind",
      { amount: 0, ledgerTarget: -50, margin: -200 },
      rule.balancedSale(outcome.hold),
    ],
    [
      "nothing when the ledgers ask for nothing, even when ahead",
      { ahead: 400, amount: 0, ledgerTarget: 0, margin: 400 },
      rule.balancedNone(outcome.hold),
    ],
  ])("explains %s", (_label, figures, expected) => {
    const sentences = explainTrade(
      makeTradeBreakdown({ ...figures, posture: Balanced }),
    );
    expect(sentences.at(-1)).toBe(expected);
  });
});

describe("explainTrade — Aggressive", () => {
  it.each([
    [
      "the full buy",
      { amount: 500, ledgerTarget: 500, margin: 200 },
      [rule.aggressiveBuy(outcome.buy("$500.00"))],
    ],
    [
      "nothing to buy once it is invested",
      {
        alreadyInvestedThisMonth: 300,
        amount: 0,
        ledgerTarget: 300,
        margin: 50,
      },
      [rule.aggressiveBuy(outcome.hold)],
    ],
    [
      "a sale to cover a cash gap",
      { ahead: 400, amount: -200, cashGap: 200, ledgerTarget: 0, margin: 400 },
      [
        COPY.cashShort("$200.00"),
        COPY.aheadAfterLedgers("$400.00"),
        rule.aggressiveSale(outcome.sell("$200.00")),
      ],
    ],
    [
      "no sale without a cash gap",
      { ahead: 400, amount: 0, cashGap: 0, ledgerTarget: 0, margin: 400 },
      [
        COPY.cashCovered,
        COPY.aheadAfterLedgers("$400.00"),
        rule.aggressiveSale(outcome.hold),
      ],
    ],
    [
      "no sale when not ahead",
      { ahead: 0, amount: 0, cashGap: 200, ledgerTarget: 0, margin: -100 },
      [
        COPY.cashShort("$200.00"),
        COPY.notAheadAfterLedgers,
        rule.aggressiveSale(outcome.hold),
      ],
    ],
  ])("explains %s", (_label, figures, expected) => {
    const sentences = explainTrade(
      makeTradeBreakdown({ ...figures, posture: Aggressive }),
    );
    expect(sentences.slice(-expected.length)).toEqual(expected);
  });
});

describe("explainTrade — Conservative", () => {
  it.each([
    [
      "a buy, less what is ahead",
      { ahead: 0, amount: 300, ledgerTarget: 500, margin: 200 },
      [COPY.notAheadAfterLedgers, rule.conservativeBuy(outcome.buy("$300.00"))],
    ],
    [
      "a sale of what is still ahead after a buy",
      { ahead: 250, amount: -250, ledgerTarget: 150, margin: 400 },
      [
        COPY.aheadAfterLedgers("$250.00"),
        rule.conservativeBuy(outcome.sell("$250.00")),
      ],
    ],
    [
      "a sale of everything ahead",
      { ahead: 400, amount: -400, ledgerTarget: 0, margin: 400 },
      [
        COPY.aheadAfterLedgers("$400.00"),
        rule.conservativeSale(outcome.sell("$400.00")),
      ],
    ],
    [
      "nothing when behind",
      { ahead: 0, amount: 0, ledgerTarget: 0, margin: -100 },
      [COPY.notAheadAfterLedgers, rule.conservativeSale(outcome.hold)],
    ],
  ])("explains %s", (_label, figures, expected) => {
    const sentences = explainTrade(
      makeTradeBreakdown({ ...figures, posture: Conservative }),
    );
    expect(sentences.slice(-expected.length)).toEqual(expected);
  });
});
