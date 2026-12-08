import { describe, expect, it } from "vitest";

import {
  type InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";

import {
  computeInvestmentsSummary,
  type InvestmentsSummaryInput,
} from "./investments-summary";
import type { LedgerMonthFigures } from "./ledger-month-figures";

function makeLedgerMonthFigures(
  overrides: Partial<LedgerMonthFigures> = {},
): LedgerMonthFigures {
  return {
    cashBalance: 1000,
    cashCap: 1000,
    investmentBalance: 500,
    ledgerId: "ledger-1",
    ledgerName: "Primary",
    monthlyInvestmentTarget: 0,
    ...overrides,
  };
}

function makeInvestmentAccount(
  overrides: Partial<InvestmentAccount> = {},
): InvestmentAccount {
  return {
    id: "acct-1",
    name: "Brokerage",
    currentPercent: 50,
    targetPercent: 50,
    ...overrides,
  };
}

function makeInput(
  overrides: Partial<InvestmentsSummaryInput> = {},
): InvestmentsSummaryInput {
  return {
    accountBalances: undefined,
    accounts: [],
    ledgerFigures: [],
    posture: Posture.Aggressive,
    ...overrides,
  };
}

describe("computeInvestmentsSummary — totals", () => {
  const twoLedgers = makeInput({
    ledgerFigures: [
      makeLedgerMonthFigures({
        investmentBalance: 800,
        monthlyInvestmentTarget: 200,
      }),
      makeLedgerMonthFigures({
        ledgerId: "ledger-2",
        investmentBalance: 750,
        monthlyInvestmentTarget: -150,
      }),
    ],
  });

  it("sums every ledger's investment portion", () => {
    expect(computeInvestmentsSummary(twoLedgers).totalInvested).toBe(1550);
  });

  it("sums positive ledger targets as buys", () => {
    expect(computeInvestmentsSummary(twoLedgers).buysTotal).toBe(200);
  });

  it("sums negative ledger targets as sells", () => {
    expect(computeInvestmentsSummary(twoLedgers).sellsTotal).toBe(150);
  });

  it("recommends the net of buys and sells", () => {
    expect(computeInvestmentsSummary(twoLedgers).recommendedAmount).toBe(50);
  });

  it("rounds floating-point residue to a zero recommendation", () => {
    const summary = computeInvestmentsSummary(
      makeInput({
        ledgerFigures: [
          makeLedgerMonthFigures({ monthlyInvestmentTarget: 0.1 }),
          makeLedgerMonthFigures({ monthlyInvestmentTarget: 0.2 }),
          makeLedgerMonthFigures({ monthlyInvestmentTarget: -0.3 }),
        ],
      }),
    );
    expect(summary.recommendedAmount).toBe(0);
  });
});

describe("computeInvestmentsSummary — without account balances", () => {
  const noBalances = makeInput({
    accounts: [makeInvestmentAccount()],
    ledgerFigures: [makeLedgerMonthFigures({ monthlyInvestmentTarget: 300 })],
    posture: Posture.Balanced,
  });

  it("leaves margin undefined", () => {
    expect(computeInvestmentsSummary(noBalances).margin).toBeUndefined();
  });

  it("does not adjust the recommendation", () => {
    expect(computeInvestmentsSummary(noBalances).recommendedAmount).toBe(300);
  });

  it("has no holding split", () => {
    expect(computeInvestmentsSummary(noBalances).holdingSplit).toBeUndefined();
  });
});

describe("computeInvestmentsSummary — margin and posture", () => {
  const ahead = makeInput({
    accountBalances: [{ accountId: "acct-1", balance: 700 }],
    posture: Posture.Balanced,
    ledgerFigures: [
      makeLedgerMonthFigures({
        investmentBalance: 500,
        monthlyInvestmentTarget: 200,
      }),
    ],
  });

  it("computes margin as actual minus theoretical invested", () => {
    expect(computeInvestmentsSummary(ahead).margin).toBe(200);
  });

  it("offsets a buy recommendation by positive margin under Balanced", () => {
    expect(computeInvestmentsSummary(ahead).recommendedAmount).toBe(0);
  });

  it("ignores margin under Aggressive", () => {
    expect(
      computeInvestmentsSummary({ ...ahead, posture: Posture.Aggressive })
        .recommendedAmount,
    ).toBe(200);
  });
});

describe("computeInvestmentsSummary — holding split", () => {
  const buy = makeInput({
    accountBalances: [
      { accountId: "under", balance: 200 },
      { accountId: "over", balance: 800 },
    ],
    accounts: [
      makeInvestmentAccount({ id: "under", name: "Bonds", targetPercent: 40 }),
      makeInvestmentAccount({ id: "over", name: "Stocks", targetPercent: 60 }),
    ],
    ledgerFigures: [
      makeLedgerMonthFigures({
        investmentBalance: 1000,
        monthlyInvestmentTarget: 300,
      }),
    ],
  });

  it("puts a buy into the accounts below target by actual balance", () => {
    expect(computeInvestmentsSummary(buy).holdingSplit).toEqual([
      { accountId: "under", accountName: "Bonds", amount: 300 },
      { accountId: "over", accountName: "Stocks", amount: 0 },
    ]);
  });

  it("has no split for a sell recommendation", () => {
    const sell = {
      ...buy,
      ledgerFigures: [
        makeLedgerMonthFigures({ monthlyInvestmentTarget: -200 }),
      ],
    };
    expect(computeInvestmentsSummary(sell).holdingSplit).toBeUndefined();
  });
});
