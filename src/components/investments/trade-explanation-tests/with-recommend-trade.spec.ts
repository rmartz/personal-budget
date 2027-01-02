import { describe, expect, it } from "vitest";

import { TRADE_EXPLANATION_COPY as COPY } from "@/components/investments/copy";
import { explainTrade } from "@/components/investments/trade-explanation";
import { Posture } from "@/lib/firebase/schema/investments";
import {
  recommendTrade,
  type TradeRecommendationInput,
} from "@/lib/reconciliation/posture-recommendation";

const { Aggressive, Balanced, Conservative } = Posture;
const { outcome, rule } = COPY;

describe("explainTrade — with recommendTrade's own figures", () => {
  const explained = (input: Partial<TradeRecommendationInput>) =>
    explainTrade(
      recommendTrade({
        alreadyInvestedThisMonth: 0,
        freeCash: 10_000,
        invested: 20_000,
        ledgerTarget: 0,
        margin: 0,
        posture: Balanced,
        ...input,
      }),
    );

  it.each([
    [
      "a Balanced buy the ledgers ask for, whatever the gain",
      { ledgerTarget: 600, margin: 750 },
      [
        COPY.ledgersBuy("$600.00"),
        COPY.marginAhead("$750.00"),
        rule.ledgersOnly.balanced(outcome.buy("$600.00")),
      ],
    ],
    [
      "an Aggressive buy, less what is invested",
      { alreadyInvestedThisMonth: 200, ledgerTarget: 500, posture: Aggressive },
      [
        COPY.ledgersBuy("$500.00"),
        COPY.marginEven,
        COPY.alreadyInvested("$200.00"),
        rule.ledgersOnly.aggressive(outcome.buy("$300.00")),
      ],
    ],
    [
      "an Aggressive buy to catch up",
      { freeCash: 5976.9, margin: -7007.23, posture: Aggressive },
      [
        COPY.ledgersNone,
        COPY.marginBehind("$7,007.23"),
        COPY.behindAfterLedgers("$7,007.23"),
        COPY.cashLeft("$5,976.90"),
        rule.aggressiveCatchUp(outcome.buy("$5,976.90")),
      ],
    ],
    [
      "a buy lowered by deposits scheduled for the Ledgers",
      { freeCash: 2000, ledgerTarget: 800, scheduledDeposits: 1500 },
      [
        COPY.ledgersBuy("$800.00"),
        COPY.marginEven,
        COPY.cashLeft("$2,000.00"),
        COPY.scheduledDeposits({ amount: "$1,500.00" }),
        rule.cashShortfall(outcome.buy("$500.00")),
      ],
    ],
    [
      "a gain Conservative keeps for deposits scheduled to invest",
      { margin: 800, posture: Conservative, scheduledToInvest: 800 },
      [
        COPY.ledgersNone,
        COPY.marginAhead("$800.00"),
        COPY.leadScheduled({ amount: "$800.00" }),
        rule.ledgersOnly.conservative(outcome.hold),
      ],
    ],
    [
      "a Conservative sale of the gain left after a buy",
      { ledgerTarget: 150, margin: 400, posture: Conservative },
      [
        COPY.ledgersBuy("$150.00"),
        COPY.marginAhead("$400.00"),
        COPY.aheadAfterLedgers("$400.00"),
        rule.conservativeAhead(outcome.sell("$250.00")),
      ],
    ],
    [
      "no Conservative buy when behind",
      { margin: -100, posture: Conservative },
      [
        COPY.ledgersNone,
        COPY.marginBehind("$100.00"),
        COPY.notInvested({ amount: "$100.00" }),
        rule.ledgersOnly.conservative(outcome.hold),
      ],
    ],
    [
      "a sale smaller by what is already in cash",
      { freeCash: -300, ledgerTarget: -500, margin: -200 },
      [
        COPY.ledgersSell("$500.00"),
        COPY.marginBehind("$200.00"),
        COPY.saleAlreadyInCash({ amount: "$200.00" }),
        rule.ledgersOnly.balanced(outcome.sell("$300.00")),
      ],
    ],
    [
      "a sale cash covers in part",
      { freeCash: -200, ledgerTarget: -300 },
      [
        COPY.ledgersSell("$300.00"),
        COPY.marginEven,
        COPY.saleCovered({ amount: "$100.00" }),
        rule.ledgersOnly.balanced(outcome.sell("$200.00")),
      ],
    ],
    [
      "a buy investments kept from an earlier sale fill",
      { kept: 300, keptConfirmed: true, ledgerTarget: 300, margin: 300 },
      [
        COPY.ledgersBuy("$300.00"),
        COPY.marginAhead("$300.00"),
        COPY.buyAlreadyHeld({ amount: "$300.00" }),
        rule.ledgersOnly.balanced(outcome.hold),
      ],
    ],
    [
      "a sale a cash shortfall makes of a buy they would fill",
      {
        freeCash: -250,
        kept: 300,
        keptConfirmed: true,
        ledgerTarget: 300,
        margin: 300,
      },
      [
        COPY.ledgersBuy("$300.00"),
        COPY.marginAhead("$300.00"),
        COPY.cashShort("$250.00"),
        rule.cashShortfall(outcome.sell("$250.00")),
      ],
    ],
    [
      "a Conservative sale of a gain beside a buy they fill",
      {
        kept: 300,
        keptConfirmed: true,
        ledgerTarget: 300,
        margin: 1000,
        posture: Conservative,
      },
      [
        COPY.ledgersBuy("$300.00"),
        COPY.marginAhead("$1,000.00"),
        COPY.buyAlreadyHeld({ amount: "$300.00" }),
        COPY.aheadAfterLedgers("$700.00"),
        rule.conservativeAhead(outcome.sell("$700.00")),
      ],
    ],
    [
      "a buy cut to the cash left, with investments Conservative keeps",
      {
        freeCash: 100,
        kept: 300,
        ledgerTarget: 300,
        margin: 300,
        posture: Conservative,
      },
      [
        COPY.ledgersBuy("$300.00"),
        COPY.marginAhead("$300.00"),
        COPY.buyMayBeHeld({ amount: "$300.00" }),
        COPY.kept({ amount: "$300.00" }),
        COPY.cashLeft("$100.00"),
        rule.cashShortfall(outcome.buy("$100.00")),
      ],
    ],
    [
      "a buy they may fill, with a Holding's value not entered",
      { kept: 300, ledgerTarget: 300, margin: 300 },
      [
        COPY.ledgersBuy("$300.00"),
        COPY.marginAhead("$300.00"),
        COPY.buyMayBeHeld({ amount: "$300.00" }),
        rule.ledgersOnly.balanced(outcome.buy("$300.00")),
      ],
    ],
    [
      "investments Conservative keeps from an earlier sale",
      { kept: 300, margin: 300, posture: Conservative },
      [
        COPY.ledgersNone,
        COPY.marginAhead("$300.00"),
        COPY.kept({ amount: "$300.00" }),
        rule.ledgersOnly.conservative(outcome.hold),
      ],
    ],
    [
      "a sale to cover cash that is short",
      { freeCash: -200, margin: 400 },
      [
        COPY.ledgersNone,
        COPY.marginAhead("$400.00"),
        COPY.cashShort("$200.00"),
        rule.cashShortfall(outcome.sell("$200.00")),
      ],
    ],
    [
      "a whole sale while behind when cash needs all of it",
      { freeCash: -500, ledgerTarget: -500, margin: -200 },
      [
        COPY.ledgersSell("$500.00"),
        COPY.marginBehind("$200.00"),
        rule.ledgersOnly.balanced(outcome.sell("$500.00")),
      ],
    ],
    [
      "a buy cut to the cash left over",
      { freeCash: 300, ledgerTarget: 500, posture: Aggressive },
      [
        COPY.ledgersBuy("$500.00"),
        COPY.marginEven,
        COPY.cashLeft("$300.00"),
        rule.cashShortfall(outcome.buy("$300.00")),
      ],
    ],
  ])("explains %s", (_label, input, expected) => {
    expect(explained(input)).toEqual(expected);
  });
});
