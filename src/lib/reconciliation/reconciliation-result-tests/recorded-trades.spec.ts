import { describe, expect, it } from "vitest";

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

// The same month once some of the sale is recorded: the holdings are worth
// that much less, as their estimate adds the trades (#1202).
function afterSelling(
  sold: { bonds: number; stocks: number },
  overrides: Partial<ReconciliationInputs> = {},
): Partial<ReconciliationInputs> {
  const total = sold.bonds + sold.stocks;
  return {
    ...shortOfCash,
    alreadyInvestedThisMonth: -total,
    holdingBalances: { bonds: 4000 - sold.bonds, stocks: 6000 - sold.stocks },
    tradesSinceCashEntered: [{ amount: -total }],
    ...overrides,
  };
}

describe("calculateReconciliation with trades recorded since the cash was entered (#1210)", () => {
  it("recommends the whole sale while none is recorded", () => {
    expect(resultOf(shortOfCash).recommendedInvestment).toBe(-3600);
  });

  it("recommends no trade once the recorded sale covers it", () => {
    const result = resultOf(afterSelling({ bonds: 1440, stocks: 2160 }));
    expect(result.recommendedInvestment).toBe(0);
  });

  it("recommends only what is left after a partial sale", () => {
    const result = resultOf(afterSelling({ bonds: 1440, stocks: 0 }));
    expect(result.recommendedInvestment).toBe(-2160);
  });

  it("keeps the transfers once the recorded sale covers the trade", () => {
    const planned = resultOf(shortOfCash).accountTransfers;
    const result = resultOf(afterSelling({ bonds: 1440, stocks: 2160 }));
    expect(result.accountTransfers).toEqual(planned);
  });

  it("leaves no cash gap once the recorded sale covers the trade", () => {
    const result = resultOf(afterSelling({ bonds: 1440, stocks: 2160 }));
    expect(result.cashGap).toBe(0);
  });

  it("lists no sale into an account once it is recorded", () => {
    const result = resultOf(afterSelling({ bonds: 1440, stocks: 2160 }));
    expect(result.tradeSettlements).toBeUndefined();
  });

  it("counts a sale once when the cash entered already includes it", () => {
    const result = resultOf(
      afterSelling(
        { bonds: 1440, stocks: 2160 },
        {
          accountBalances: { checking: 3000, mm: 8600, savings: 1000 },
          tradesSinceCashEntered: [],
        },
      ),
    );
    expect(result.recommendedInvestment).toBe(0);
  });

  it("settles a recorded sale through the account it names", () => {
    const result = resultOf(
      afterSelling(
        { bonds: 1440, stocks: 2160 },
        {
          tradesSinceCashEntered: [
            { amount: -3600, settlementAccountId: "checking" },
          ],
        },
      ),
    );
    expect(result.accountTransfers).toEqual([
      { amount: 1000, fromAccountId: "checking", toAccountId: "savings" },
      { amount: 3000, fromAccountId: "checking", toAccountId: "mm" },
    ]);
  });
});
