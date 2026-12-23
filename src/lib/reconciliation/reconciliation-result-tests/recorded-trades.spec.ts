import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import { resultOf } from "@/lib/reconciliation/reconciliation-result-tests/fixtures";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";

// The ledgers hold more cash than the accounts have free, so the month sells
// $3,600 into the money market to cover it: $2,160 of stocks and $1,440 of
// bonds. The holdings match the ledgers' month-start portion of 10,000.
const shortOfCash: Partial<ReconciliationInputs> = {
  holdingBalances: { bonds: 4000, stocks: 6000 },
  ledgers: [
    {
      cashBalance: 8000,
      investmentBalance: 10200,
      ledgerId: "ledger",
      monthlyInvestmentTarget: 200,
    },
  ],
};

// Every balance was entered on Dec 10 at noon (UTC).
const enteredAt = new Date("2026-12-10T12:00:00.000Z");
const cashEnteredAt = {
  checking: enteredAt,
  mm: enteredAt,
  savings: enteredAt,
};
// Recorded after the balances were entered.
const recordedAt = new Date("2026-12-10T15:00:00.000Z");

// The same month once some of the sale is recorded: the holdings are worth
// that much less, as their estimate adds the trades (#1202). The sale names
// no settlement account, so it settles through the trade account, the money
// market.
function afterSelling(
  sold: { bonds: number; stocks: number },
  overrides: Partial<ReconciliationInputs> = {},
): Partial<ReconciliationInputs> {
  const total = sold.bonds + sold.stocks;
  return {
    ...shortOfCash,
    alreadyInvestedThisMonth: -total,
    cashEnteredAt,
    holdingBalances: { bonds: 4000 - sold.bonds, stocks: 6000 - sold.stocks },
    recordedTradesThisMonth: [
      {
        amount: -total,
        createdAt: recordedAt,
        date: "2026-12-10",
        holdingId: "stocks",
      },
    ],
    soldThisMonth: total,
    ...overrides,
  };
}

const fullSale = { bonds: 1440, stocks: 2160 };

describe("calculateReconciliation with recorded trades (#1210)", () => {
  it("recommends the whole sale while none is recorded", () => {
    expect(resultOf(shortOfCash).recommendedInvestment).toBe(-3600);
  });

  it("recommends no trade once the recorded sale covers it", () => {
    expect(resultOf(afterSelling(fullSale)).recommendedInvestment).toBe(0);
  });

  it("recommends only what is left after a partial sale", () => {
    const result = resultOf(afterSelling({ bonds: 1440, stocks: 0 }));
    expect(result.recommendedInvestment).toBe(-2160);
  });

  it("keeps the transfers once the recorded sale covers the trade", () => {
    const planned = resultOf(shortOfCash).accountTransfers;
    expect(resultOf(afterSelling(fullSale)).accountTransfers).toEqual(planned);
  });

  it("leaves no cash gap once the recorded sale covers the trade", () => {
    expect(resultOf(afterSelling(fullSale)).cashGap).toBe(0);
  });

  it("lists no sale into an account once it is recorded", () => {
    expect(resultOf(afterSelling(fullSale)).tradeSettlements).toBeUndefined();
  });

  it("settles a sale naming no account through the trade account", () => {
    expect(resultOf(afterSelling(fullSale)).recordedSettlements).toEqual([
      { accountId: "mm", amount: -3600 },
    ]);
  });

  it("settles a recorded sale through the account it names", () => {
    const result = resultOf(
      afterSelling(fullSale, {
        recordedTradesThisMonth: [
          {
            amount: -3600,
            createdAt: recordedAt,
            date: "2026-12-10",
            holdingId: "stocks",
            settlementAccountId: "checking",
          },
        ],
      }),
    );
    expect(result.recordedSettlements).toEqual([
      { accountId: "checking", amount: -3600 },
    ]);
  });

  it("counts a sale once when its account is re-entered after it", () => {
    const result = resultOf(
      afterSelling(fullSale, {
        accountBalances: { checking: 3000, mm: 8600, savings: 1000 },
        cashEnteredAt: {
          ...cashEnteredAt,
          mm: new Date("2026-12-10T16:00:00.000Z"),
        },
      }),
    );
    expect(result.recommendedInvestment).toBe(0);
  });

  it("still counts a sale when another account is re-entered after it", () => {
    const result = resultOf(
      afterSelling(fullSale, {
        cashEnteredAt: {
          ...cashEnteredAt,
          checking: new Date("2026-12-10T16:00:00.000Z"),
        },
      }),
    );
    expect(result.recommendedInvestment).toBe(0);
  });
});

describe("calculateReconciliation — Conservative with recorded sales (#1210)", () => {
  // Investments are $1,000 ahead of the ledgers, so Conservative sells it
  // on top of the ledgers' $200 buy: a sale of $800.
  const ahead: Partial<ReconciliationInputs> = {
    holdingBalances: { bonds: 4400, stocks: 6600 },
    ledgers: [
      {
        cashBalance: 100,
        investmentBalance: 10200,
        ledgerId: "ledger",
        monthlyInvestmentTarget: 200,
      },
    ],
    posture: Posture.Conservative,
  };

  it("sells the lead less the ledgers' buy", () => {
    expect(resultOf(ahead).recommendedInvestment).toBe(-800);
  });

  it("sells nothing more once the sale is recorded", () => {
    const result = resultOf({
      ...ahead,
      alreadyInvestedThisMonth: -800,
      holdingBalances: { bonds: 4080, stocks: 6120 },
      soldThisMonth: 800,
    });
    expect(result.recommendedInvestment).toBe(0);
  });

  // The holdings entered before the sale: their balances don't include it.
  const enteredBeforeSale: Partial<ReconciliationInputs> = {
    ...ahead,
    alreadyInvestedThisMonth: -800,
    holdingEnteredAt: { bonds: enteredAt, stocks: enteredAt },
    recordedTradesThisMonth: [
      {
        amount: -320,
        createdAt: recordedAt,
        date: "2026-12-10",
        holdingId: "bonds",
      },
      {
        amount: -480,
        createdAt: recordedAt,
        date: "2026-12-10",
        holdingId: "stocks",
      },
    ],
    soldThisMonth: 800,
  };

  it("sells nothing more when the holdings were entered before the sale", () => {
    expect(resultOf(enteredBeforeSale).recommendedInvestment).toBe(0);
  });

  it("lists the sale off the entered holdings", () => {
    expect(resultOf(enteredBeforeSale).recordedHoldingTrades).toEqual([
      { amount: -320, holdingId: "bonds" },
      { amount: -480, holdingId: "stocks" },
    ]);
  });

  it("sells the lead less a sale entered by hand", () => {
    expect(
      resultOf({
        ...ahead,
        alreadyInvestedThisMonth: -800,
        holdingBalances: { bonds: 4080, stocks: 6120 },
      }).recommendedInvestment,
    ).toBe(0);
  });
});
