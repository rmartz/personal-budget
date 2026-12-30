import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { ledgerCounts } from "@/lib/reconciliation/ledger-counts";

const { Deposit, Expense } = BudgetLedgerTransactionType;

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    amount: 500,
    createdAt: new Date("2026-11-01T12:00:00.000Z"),
    date: "2026-12-20",
    description: "Sample",
    id: "scheduled",
    ledgerId: "home",
    order: "V",
    type: Deposit,
    ...overrides,
  };
}

/** What is scheduled on December 10, with everything by then counted. */
const totalOf = (transactions: BudgetLedgerTransaction[], cashCap?: number) =>
  ledgerCounts({
    billPaymentIds: new Set(),
    bounds: { end: "2027-01-01", start: "2026-12-01" },
    ledgers: [{ cashCap, id: "home", name: "Home" }],
    postedThrough: "2026-12-10",
    transactions,
  }).scheduledDeposits;

describe("ledgerCounts — scheduled deposits", () => {
  it("counts the part over a cash cap, which is to invest", () => {
    expect(totalOf([makeTransaction()], 200)).toBe(500);
  });

  it("leaves out what only brings an overspent Ledger back to $0", () => {
    const spent = makeTransaction({
      amount: 300,
      date: "2026-12-05",
      id: "spent",
      type: Expense,
    });
    expect(totalOf([spent, makeTransaction()])).toBe(200);
  });

  it("counts a starting balance's cash but not what came in invested", () => {
    expect(
      totalOf([
        makeTransaction({
          investedAmount: 400,
          kind: "startingBalance",
        }),
      ]),
    ).toBe(100);
  });

  it("leaves out a transfer from another Ledger", () => {
    expect(totalOf([makeTransaction({ transferId: "move" })])).toBe(0);
  });

  it("leaves out a deposit after the month and one in no Ledger", () => {
    expect(
      totalOf([
        makeTransaction({ date: "2027-01-01" }),
        makeTransaction({ id: "orphan", ledgerId: "gone" }),
      ]),
    ).toBe(0);
  });
});

describe("ledgerCounts — a sale the waiting deposits would prevent", () => {
  const makeDated = (
    ledgerId: string,
    amount: number,
    date: string,
    type: typeof Deposit | typeof Expense = Deposit,
  ) =>
    makeTransaction({
      amount,
      date,
      id: `${ledgerId}_${date}`,
      ledgerId,
      type,
    });

  /** Each Ledger's sale and cash, at a $1,000 cash cap, on December 10. */
  const figuresOf = (transactions: BudgetLedgerTransaction[]) =>
    ledgerCounts({
      billPaymentIds: new Set(),
      bounds: { end: "2027-01-01", start: "2026-12-01" },
      ledgers: ["home", "trips", "car"].map((id) => ({
        cashCap: 1000,
        id,
        name: id,
      })),
      postedThrough: "2026-12-10",
      transactions,
    }).ledgers.map((f) => [f.monthlyInvestmentTarget, f.cashBalance]);

  const opened = ["home", "trips", "car"].map((id) =>
    makeDated(id, 4000, "2026-11-01"),
  );

  it("comes off that Ledger's cash, down to $0", () => {
    expect(
      figuresOf([
        ...opened,
        makeDated("home", 1700, "2026-12-05", Expense),
        makeDated("home", 1700, "2026-12-20"),
      ])[0],
    ).toEqual([0, 0]);
  });

  it("is only what the deposits cover when two Ledgers sell", () => {
    const targets = figuresOf([
      ...opened,
      makeDated("home", 2000, "2026-12-05", Expense),
      makeDated("trips", 2000, "2026-12-05", Expense),
      makeDated("home", 1600, "2026-12-20"),
    ]).map(([target]) => target);
    expect(targets).toEqual([-400, -1000, 0]);
  });

  it("is only the Ledgers' net sale when another one buys", () => {
    const targets = figuresOf([
      ...opened,
      makeDated("trips", 2000, "2026-12-05", Expense),
      makeDated("car", 400, "2026-12-05"),
      makeDated("home", 3000, "2026-12-20"),
    ]).map(([target]) => target);
    expect(targets).toEqual([0, -400, 400]);
  });
});

describe("ledgerCounts — what is scheduled for each Ledger (#1360)", () => {
  it("gives the cash part by Ledger, and leaves out one with none", () => {
    expect(
      ledgerCounts({
        billPaymentIds: new Set(),
        bounds: { end: "2027-01-01", start: "2026-12-01" },
        ledgers: [
          { cashCap: 200, id: "home", name: "Home" },
          { id: "car", name: "Car" },
          { id: "trips", name: "Trips" },
        ],
        postedThrough: "2026-12-10",
        transactions: [
          makeTransaction(),
          makeTransaction({ amount: 80, id: "fuel", ledgerId: "car" }),
        ],
      }).scheduledCash,
    ).toEqual({ car: 80, home: 200 });
  });
});
