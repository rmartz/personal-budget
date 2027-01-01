import { describe, expect, it } from "vitest";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  type CashBreakdown,
  cashBreakdown,
} from "@/lib/reconciliation/cash-breakdown";
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";
import {
  checking,
  moneyMarket,
  rent,
  resultOf,
  savings,
} from "@/lib/reconciliation/reconciliation-result-tests/fixtures";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

// Cash in the accounts: $2,000 Everyday (its float), $4,010 Savings (its
// float) and the given Long-term balance, with a Long-term float of
// `longTermFloat`, no bills and no ledgers.
function withCash(
  longTerm: number,
  longTermFloat?: number,
): Partial<ReconciliationInputs> {
  return {
    billPayments: [],
    accountBalances: { checking: 2000, mm: longTerm, savings: 4010 },
    accounts: [
      { ...checking, targetFloat: 2000 },
      { ...savings, targetFloat: 4010 },
      { ...moneyMarket, targetFloat: longTermFloat },
    ],
    holdingBalances: {},
    holdings: [],
    ledgers: [],
  };
}

// A sale into the money market, recorded after its balance was entered.
function soldSinceEntered(amount: number): Partial<ReconciliationInputs> {
  return {
    cashEnteredAt: { mm: new Date("2026-12-10T12:00:00.000Z") },
    recordedTradesThisMonth: [
      {
        amount: -amount,
        createdAt: new Date("2026-12-10T13:00:00.000Z"),
        date: "2026-12-10",
        holdingId: "stocks",
        settlementAccountId: "mm",
      },
    ],
  };
}

// The rows' signed total, in whole cents: what the remainder row must show.
function rowsTotal({
  accountCash,
  expensesAndReserves,
  ledgerCash,
  trade,
}: CashBreakdown): number {
  const tradeCents =
    trade === undefined
      ? 0
      : dollarsToWholeCents(
          trade.kind === "buy" ? -trade.amount : trade.amount,
        );
  return (
    dollarsToWholeCents(accountCash) +
    tradeCents -
    dollarsToWholeCents(expensesAndReserves) -
    dollarsToWholeCents(ledgerCash)
  );
}

function signedRemainder({ remainder }: CashBreakdown): number {
  const cents = dollarsToWholeCents(remainder.amount);
  return remainder.kind === "gap" ? -cents : cents;
}

describe("cashBreakdown", () => {
  it("leaves as free cash what the trade, bills and reserves don't take", () => {
    const breakdown = cashBreakdown(resultOf());
    expect(dollarsToWholeCents(breakdown.freeCash)).toBe(
      rowsTotal(breakdown) + dollarsToWholeCents(breakdown.ledgerCash),
    );
  });

  it("leaves free cash below zero when the bills and reserves need more", () => {
    // $6,510 of cash against $6,710 of reserves.
    expect(cashBreakdown(resultOf(withCash(500, 700))).freeCash).toBe(-200);
  });

  it("compares the free cash with the ledger cash", () => {
    const breakdown = cashBreakdown(resultOf(withCash(500, 700)));
    expect(
      dollarsToWholeCents(breakdown.freeCash) -
        dollarsToWholeCents(breakdown.ledgerCash),
    ).toBe(signedRemainder(breakdown));
  });

  it("subtracts a buy from the cash in the accounts", () => {
    // $9,000 of cash; the ledgers buy $200.
    const breakdown = cashBreakdown(resultOf());
    expect(breakdown).toMatchObject({
      accountCash: 9000,
      trade: { amount: 200, kind: "buy" },
    });
  });

  it("adds up to the unallocated cash after a buy", () => {
    const result = resultOf();
    const breakdown = cashBreakdown(result);
    expect(rowsTotal(breakdown)).toBe(
      dollarsToWholeCents(result.unallocatedCash),
    );
  });

  it("adds a sale to the cash in the accounts", () => {
    // $4,010 short, so it sells the whole $1,000 invested.
    const breakdown = cashBreakdown(
      resultOf({
        ...withCash(0),
        accountBalances: { checking: 1000, mm: 1000, savings: 0 },
        holdingBalances: { stocks: 1000 },
        holdings: [{ id: "stocks", targetPercent: 100 }],
        ledgers: [
          {
            cashBalance: 0,
            investmentBalance: 1000,
            ledgerId: "ledger",
            monthlyInvestmentTarget: 0,
          },
        ],
      }),
    );
    expect(breakdown.trade).toEqual({ amount: 1000, kind: "sell" });
  });

  it("adds up to the cash gap after a sale", () => {
    const result = resultOf({
      ...withCash(0),
      accountBalances: { checking: 1000, mm: 1000, savings: 0 },
      holdingBalances: { stocks: 1000 },
      holdings: [{ id: "stocks", targetPercent: 100 }],
      ledgers: [
        {
          cashBalance: 0,
          investmentBalance: 1000,
          ledgerId: "ledger",
          monthlyInvestmentTarget: 0,
        },
      ],
    });
    expect(cashBreakdown(result).remainder).toEqual({
      amount: result.cashGap,
      kind: "gap",
    });
  });

  it("counts a sale recorded since the cash was entered as account cash (#1210)", () => {
    const entered = cashBreakdown(resultOf(withCash(500))).accountCash;
    const result = resultOf({ ...withCash(500), ...soldSinceEntered(300) });
    expect(cashBreakdown(result).accountCash).toBe(entered + 300);
  });

  it("has no trade row when there is no trade", () => {
    expect(cashBreakdown(resultOf(withCash(500))).trade).toBeUndefined();
  });

  it("counts the targets and the Long-term floats as bills and reserves", () => {
    expect(
      cashBreakdown(resultOf(withCash(1000, 700))).expensesAndReserves,
    ).toBe(2000 + 4010 + 700);
  });

  it("splits off the accounts' reserves from the expenses", () => {
    // $6,710 of floats and $150 of expenses.
    const breakdown = cashBreakdown(
      resultOf({
        ...withCash(1000, 700),
        billPayments: [{ ...rent, amount: 150 }],
      }),
    );
    expect(breakdown.expensesSplit).toEqual({
      expenses: 150,
      reserves: 2000 + 4010 + 700,
    });
  });

  it("splits the expenses into Bills and what is held for cards", () => {
    const breakdown = cashBreakdown(
      resultOf({
        ...withCash(1000, 700),
        billPayments: [{ ...rent, amount: 150.1 }],
        cardBalances: { rewards: { statementBalance: 80.2 } },
        cards: [{ id: "rewards", name: "Rewards Card" }],
      }),
      80.2,
    );
    expect(breakdown.expensesSplit).toEqual({
      byKind: { bills: 150.1, cards: 80.2 },
      expenses: 230.3,
      reserves: 2000 + 4010 + 700,
    });
  });

  it("keeps expenses below zero when reserves are more than the targets", () => {
    // A card's credit balance can leave the targets below the reserves:
    // $5,000 of targets ($1,800 and $3,200) against $5,500 of reserves.
    const result = makeReconciliationResult({
      accountTargets: [
        {
          accountId: "checking",
          float: 2500,
          holds: 0,
          pays: 0,
          target: 1800,
          tier: ReconciliationAccountTier.ShortTerm,
        },
        {
          accountId: "savings",
          float: 3000,
          holds: 0,
          pays: 0,
          target: 3200,
          tier: ReconciliationAccountTier.Reserve,
        },
      ],
    });
    expect(cashBreakdown(result).expensesSplit).toEqual({
      expenses: -500,
      reserves: 5500,
    });
  });

  it("has no split for a month without account targets", () => {
    const result = {
      ...resultOf(withCash(1000, 700)),
      accountTargets: undefined,
    };
    expect(cashBreakdown(result).expensesSplit).toBeUndefined();
  });

  it("counts the ledgers' cash on its own row", () => {
    const breakdown = cashBreakdown(
      resultOf({
        ...withCash(1000, 700),
        ledgers: [
          {
            cashBalance: 250,
            investmentBalance: 0,
            ledgerId: "ledger",
            monthlyInvestmentTarget: 0,
          },
        ],
      }),
    );
    expect(breakdown).toMatchObject({
      expensesAndReserves: 2000 + 4010 + 700,
      ledgerCash: 250,
    });
  });

  it("shows a surplus as unallocated cash", () => {
    expect(cashBreakdown(resultOf(withCash(1000, 700))).remainder).toEqual({
      amount: 300,
      kind: "unallocated",
    });
  });

  it("shows nothing left over as unallocated cash of zero", () => {
    expect(cashBreakdown(resultOf(withCash(700, 700))).remainder).toEqual({
      amount: 0,
      kind: "unallocated",
    });
  });

  it("shows a shortfall as the cash gap, as a positive amount", () => {
    const result = resultOf(withCash(500, 700));
    expect(cashBreakdown(result).remainder).toEqual({
      amount: result.cashGap,
      kind: "gap",
    });
  });

  it.each([
    ["a buy", {}],
    ["no trade, with a surplus", withCash(1000, 700)],
    ["no trade, with nothing left over", withCash(700, 700)],
    ["no trade, with a gap", withCash(500, 700)],
    [
      "a sale recorded since the cash was entered",
      { ...withCash(500, 700), ...soldSinceEntered(300) },
    ],
  ])("matches the result's own figures: %s", (_name, overrides) => {
    const result = resultOf(overrides);
    expect(signedRemainder(cashBreakdown(result))).toBe(
      dollarsToWholeCents(result.unallocatedCash - result.cashGap),
    );
  });

  it("takes the Ledger money not invested out of the remainder (#1368)", () => {
    // $200 of the holdings' $300 is gone, and the Ledgers buy $200 more.
    const breakdown = cashBreakdown(
      resultOf({ holdingBalances: { bonds: 50, stocks: 50 } }),
    );
    expect(breakdown).toMatchObject({
      notInvested: 200,
      remainder: { amount: 4100 },
      unallocated: 3900,
    });
  });

  it("matches the result's own figures when they carry float dust", () => {
    // $110.47 in the accounts, $70.05 of targets and $0.30 of ledger cash:
    // $40.12 unallocated, each figure carrying float error.
    const accountCash = 0.1 + 0.2 + 100.07 + 10.1;
    const unallocatedCash = accountCash - 20.02 - 50.03 - 0.3;
    const result = makeReconciliationResult({
      cashBalances: { longTerm: 0.1 + 0.2, reserve: 100.07, shortTerm: 10.1 },
      cashGap: 0,
      ledgerCash: 0.3,
      recommendedInvestment: 0,
      tierTargets: {
        longTerm: unallocatedCash + 0.3,
        reserve: 50.03,
        shortTerm: 20.02,
      },
      unallocatedCash,
    });
    expect(signedRemainder(cashBreakdown(result))).toBe(4012);
  });
});
