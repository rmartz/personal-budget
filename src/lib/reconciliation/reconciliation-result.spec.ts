import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import {
  type ReconciliationExpense,
  ReconciliationExpenseType,
} from "@/lib/firebase/schema/reconciliation-expenses";

import {
  calculateReconciliation,
  type ReconciliationInputs,
} from "./reconciliation-result";

const checking: ReconciliationAccount = {
  id: "checking",
  name: "Checking",
  targetFloat: 1000,
  tier: ReconciliationAccountTier.ShortTerm,
};
const savings: ReconciliationAccount = {
  id: "savings",
  name: "Savings",
  targetFloat: 2000,
  tier: ReconciliationAccountTier.Reserve,
};
const moneyMarket: ReconciliationAccount = {
  id: "mm",
  name: "Money market",
  tier: ReconciliationAccountTier.LongTerm,
};
const legacyInvestment: ReconciliationAccount = {
  id: "legacy",
  name: "Old brokerage",
  tier: ReconciliationAccountTier.Investment,
};
const rent: ReconciliationExpense = {
  id: "rent",
  name: "Rent",
  type: ReconciliationExpenseType.StatementBalance,
  typicalAmount: 1500,
};

function makeInputs(
  overrides: Partial<ReconciliationInputs> = {},
): ReconciliationInputs {
  return {
    accountBalances: { checking: 3000, mm: 5000, savings: 1000 },
    accounts: [checking, savings, moneyMarket],
    alreadyInvestedThisMonth: 0,
    expenseAmounts: { rent: 1600 },
    expenses: [rent],
    // Holdings match the ledgers' month-start portion of 300 exactly.
    holdingBalances: { bonds: 100, stocks: 200 },
    holdings: [
      { id: "stocks", targetPercent: 60 },
      { id: "bonds", targetPercent: 40 },
    ],
    // $300 invested at the month's start, $200 more this month.
    ledgers: [
      {
        cashBalance: 100,
        investmentBalance: 500,
        ledgerId: "ledger",
        monthlyInvestmentTarget: 200,
      },
    ],
    posture: Posture.Balanced,
    ...overrides,
  };
}

function resultOf(overrides: Partial<ReconciliationInputs> = {}) {
  const { result } = calculateReconciliation(makeInputs(overrides));
  if (!result) throw new Error("Expected a complete reconciliation");
  return result;
}

const balances = makeInputs().holdingBalances;

describe("calculateReconciliation — incomplete inputs", () => {
  it("returns no result when a cash balance is missing", () => {
    const outcome = calculateReconciliation(
      makeInputs({ accountBalances: { checking: 3000 } }),
    );
    expect(outcome.result).toBeUndefined();
  });

  it("reports which expense amounts are missing", () => {
    const outcome = calculateReconciliation(makeInputs({ expenseAmounts: {} }));
    expect(outcome.completeness.missingExpenseIds).toEqual(["rent"]);
  });

  it("reports which holding balances are missing", () => {
    const outcome = calculateReconciliation(
      makeInputs({ holdingBalances: { stocks: 200 } }),
    );
    expect(outcome.missingHoldingIds).toEqual(["bonds"]);
  });

  it("returns no result without any cash account", () => {
    const outcome = calculateReconciliation(
      makeInputs({ accountBalances: {}, accounts: [] }),
    );
    expect(outcome.result).toBeUndefined();
  });

  it("asks for holdings when the ledgers hold investment money", () => {
    const outcome = calculateReconciliation(
      makeInputs({ holdingBalances: {}, holdings: [] }),
    );
    expect(outcome.holdingsNeeded).toBe(true);
  });

  it("returns no result when the ledgers' investment money has no holdings", () => {
    const outcome = calculateReconciliation(
      makeInputs({ holdingBalances: {}, holdings: [] }),
    );
    expect(outcome.result).toBeUndefined();
  });

  it("needs no holdings when the ledgers hold no investment money", () => {
    const outcome = calculateReconciliation(
      makeInputs({
        holdingBalances: {},
        holdings: [],
        ledgers: [
          {
            cashBalance: 100,
            investmentBalance: 0,
            ledgerId: "ledger",
            monthlyInvestmentTarget: 0,
          },
        ],
      }),
    );
    expect(outcome.result).toBeDefined();
  });

  it("does not require a balance for an account outside the cash tiers", () => {
    const outcome = calculateReconciliation(
      makeInputs({
        accounts: [checking, savings, moneyMarket, legacyInvestment],
      }),
    );
    expect(outcome.result).toBeDefined();
  });
});

describe("calculateReconciliation — investment", () => {
  it("sums the ledgers' investment targets for the month", () => {
    expect(resultOf().grossInvestmentTarget).toBe(200);
  });

  it("measures the margin against the ledgers' month-start investment portions", () => {
    expect(
      resultOf({ holdingBalances: { ...balances, stocks: 350 } })
        .investmentMargin,
    ).toBe(150);
  });

  it("excludes this month's contributions from the margin", () => {
    expect(
      resultOf({
        alreadyInvestedThisMonth: 150,
        holdingBalances: { ...balances, stocks: 350 },
      }).investmentMargin,
    ).toBe(0);
  });

  it("recommends the full target when there is no margin", () => {
    expect(resultOf().recommendedInvestment).toBe(200);
  });

  it("offsets a buy by a positive margin under the balanced posture", () => {
    expect(
      resultOf({ holdingBalances: { ...balances, stocks: 250 } })
        .recommendedInvestment,
    ).toBe(150);
  });

  it("ignores the margin under the aggressive posture", () => {
    expect(
      resultOf({
        holdingBalances: { ...balances, stocks: 250 },
        posture: Posture.Aggressive,
      }).recommendedInvestment,
    ).toBe(200);
  });

  it("subtracts contributions already made this month", () => {
    expect(
      resultOf({
        alreadyInvestedThisMonth: 120,
        holdingBalances: { ...balances, stocks: 320 },
      }).recommendedInvestment,
    ).toBe(80);
  });

  it("recommends a sell when the ledgers' investment portions shrank", () => {
    expect(
      resultOf({
        holdingBalances: { bonds: 150, stocks: 300 },
        ledgers: [
          {
            cashBalance: 0,
            investmentBalance: 300,
            ledgerId: "ledger",
            monthlyInvestmentTarget: -150,
          },
        ],
      }).recommendedInvestment,
    ).toBe(-150);
  });

  it("does not deepen a sell by contributions already made this month", () => {
    expect(
      resultOf({
        alreadyInvestedThisMonth: 50,
        holdingBalances: { bonds: 150, stocks: 350 },
        ledgers: [
          {
            cashBalance: 0,
            investmentBalance: 300,
            ledgerId: "ledger",
            monthlyInvestmentTarget: -150,
          },
        ],
      }).recommendedInvestment,
    ).toBe(-150);
  });

  it("splits a buy across holdings toward their target percentages", () => {
    // Stocks sit at 2/3 against a 60% target, so bonds take the whole buy.
    expect(resultOf().holdingAllocations).toEqual([
      { accountId: "stocks", allocatedAmount: 0 },
      { accountId: "bonds", allocatedAmount: 200 },
    ]);
  });

  it("allocates nothing across holdings for a sell", () => {
    expect(
      resultOf({
        ledgers: [
          {
            cashBalance: 0,
            investmentBalance: 100,
            ledgerId: "ledger",
            monthlyInvestmentTarget: -200,
          },
        ],
      }).holdingAllocations,
    ).toEqual([]);
  });
});

describe("calculateReconciliation — cash", () => {
  it("sums entered balances per cash tier", () => {
    expect(resultOf().cashBalances).toEqual({
      longTerm: 5000,
      reserve: 1000,
      shortTerm: 3000,
    });
  });

  it("takes the recommended buy out of long-term cash before targeting", () => {
    // 9000 cash − 200 invested − 2600 short-term − 2000 reserve
    expect(resultOf().tierTargets.longTerm).toBe(4200);
  });

  it("recommends transfers toward the tier targets", () => {
    expect(resultOf().tierTransfers).toEqual([
      {
        amount: 400,
        from: ReconciliationAccountTier.ShortTerm,
        to: ReconciliationAccountTier.Reserve,
      },
      {
        amount: 600,
        from: ReconciliationAccountTier.LongTerm,
        to: ReconciliationAccountTier.Reserve,
      },
    ]);
  });

  it("ignores an amount entered before an expense became NotSetAside", () => {
    const noLongerSetAside: ReconciliationExpense = {
      ...rent,
      type: ReconciliationExpenseType.NotSetAside,
    };
    expect(resultOf({ expenses: [noLongerSetAside] })).toEqual(
      resultOf({ expenseAmounts: {}, expenses: [] }),
    );
  });

  it("reports long-term cash left after the ledgers' cash portions", () => {
    expect(resultOf().unallocatedCash).toBe(4100);
  });
});
