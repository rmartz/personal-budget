import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedger } from "@/lib/firebase/schema/budget-ledgers";
import {
  type InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";

import {
  computeInvestmentsSummary,
  type InvestmentsSummaryInput,
} from "./investments-summary";

const MONTH_START = new Date(2026, 11, 1);
const LAST_MONTH = new Date(2026, 10, 10);
const THIS_MONTH = new Date(2026, 11, 5);

function makeLedger(overrides: Partial<BudgetLedger> = {}): BudgetLedger {
  return { id: "ledger-1", name: "Primary", cashCap: 1000, ...overrides };
}

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id: "tx-1",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Deposit,
    date: THIS_MONTH,
    amount: 100,
    description: "deposit",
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
    ledgers: [makeLedger()],
    monthStart: MONTH_START,
    posture: Posture.Aggressive,
    transactions: [],
    ...overrides,
  };
}

describe("computeInvestmentsSummary — ledger rows", () => {
  it("reports a ledger's cash and investment portions after all transactions", () => {
    const { ledgerRows } = computeInvestmentsSummary(
      makeInput({
        transactions: [
          makeTransaction({ id: "a", date: LAST_MONTH, amount: 1200 }),
          makeTransaction({ id: "b", amount: 300 }),
        ],
      }),
    );
    expect(ledgerRows).toEqual([
      {
        cashBalance: 1000,
        investmentBalance: 500,
        ledgerId: "ledger-1",
        ledgerName: "Primary",
        netBuySell: 300,
      },
    ]);
  });

  it("counts only this month's change in the ledger's net buy/sell", () => {
    const { ledgerRows } = computeInvestmentsSummary(
      makeInput({
        transactions: [
          makeTransaction({ id: "a", date: LAST_MONTH, amount: 1700 }),
          makeTransaction({
            id: "b",
            type: BudgetLedgerTransactionType.Expense,
            amount: 1250,
          }),
        ],
      }),
    );
    expect(ledgerRows[0]?.netBuySell).toBe(-250);
  });

  it("assigns each transaction only to its own ledger", () => {
    const { ledgerRows } = computeInvestmentsSummary(
      makeInput({
        ledgers: [makeLedger(), makeLedger({ id: "ledger-2", name: "Other" })],
        transactions: [makeTransaction({ ledgerId: "ledger-2", amount: 1400 })],
      }),
    );
    expect(ledgerRows.map((row) => row.investmentBalance)).toEqual([0, 400]);
  });
});

describe("computeInvestmentsSummary — totals", () => {
  const twoLedgers = makeInput({
    ledgers: [makeLedger(), makeLedger({ id: "ledger-2", name: "Other" })],
    transactions: [
      makeTransaction({ id: "a", date: LAST_MONTH, amount: 1600 }),
      makeTransaction({ id: "b", amount: 200 }),
      makeTransaction({
        id: "c",
        ledgerId: "ledger-2",
        date: LAST_MONTH,
        amount: 1900,
      }),
      makeTransaction({
        id: "d",
        ledgerId: "ledger-2",
        type: BudgetLedgerTransactionType.Expense,
        amount: 1150,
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
});

describe("computeInvestmentsSummary — margin and posture", () => {
  const ahead = makeInput({
    accountBalances: [{ accountId: "acct-1", balance: 700 }],
    posture: Posture.Balanced,
    transactions: [
      makeTransaction({ id: "a", date: LAST_MONTH, amount: 1300 }),
      makeTransaction({ id: "b", amount: 200 }),
    ],
  });

  it("leaves margin undefined without account balances", () => {
    expect(
      computeInvestmentsSummary({ ...ahead, accountBalances: undefined })
        .margin,
    ).toBeUndefined();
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
    accounts: [
      makeInvestmentAccount({
        id: "under",
        name: "Bonds",
        currentPercent: 20,
        targetPercent: 40,
      }),
      makeInvestmentAccount({
        id: "over",
        name: "Stocks",
        currentPercent: 80,
        targetPercent: 60,
      }),
    ],
    transactions: [makeTransaction({ amount: 1300 })],
  });

  it("puts a buy into the accounts below target", () => {
    expect(computeInvestmentsSummary(buy).holdingSplit).toEqual([
      { accountId: "under", accountName: "Bonds", amount: 300 },
      { accountId: "over", accountName: "Stocks", amount: 0 },
    ]);
  });

  it("has no split for a sell recommendation", () => {
    const sell = {
      ...buy,
      transactions: [
        makeTransaction({ id: "a", date: LAST_MONTH, amount: 1500 }),
        makeTransaction({
          id: "b",
          type: BudgetLedgerTransactionType.Expense,
          amount: 1200,
        }),
      ],
    };
    expect(computeInvestmentsSummary(sell).holdingSplit).toEqual([]);
  });
});
