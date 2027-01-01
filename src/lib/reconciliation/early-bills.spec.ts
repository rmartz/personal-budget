import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { coverEarlyBills } from "@/lib/reconciliation/early-bills";

const { Deposit, Expense } = BudgetLedgerTransactionType;

function makeTransaction(
  type: BudgetLedgerTransactionType,
  amount: number,
  date: string,
  id = `${type}_${date}`,
): BudgetLedgerTransaction {
  return {
    amount,
    createdAt: new Date("2026-11-01T12:00:00.000Z"),
    date,
    description: "Sample",
    id,
    ledgerId: "home",
    order: "V",
    type,
  };
}

const coverOf = (
  counted: BudgetLedgerTransaction[],
  early: BudgetLedgerTransaction[],
  cashCap?: number,
) =>
  coverEarlyBills({
    countedWith: (covered) => [...counted, ...covered],
    early,
    ledgers: [{ cashCap, id: "home" }],
  });

const rent = makeTransaction(Expense, 1500, "2026-12-30", "rent");
const deposit = makeTransaction(Deposit, 2000, "2026-12-01");

describe("coverEarlyBills (#1360)", () => {
  it("covers one its Ledger holds enough for, whatever comes later", () => {
    const later = makeTransaction(Expense, 1500, "2027-01-20");
    expect(coverOf([deposit, later], [rent]).earlyBills).toEqual({
      rent: 1500,
    });
  });

  it("gives the earlier one the cash first", () => {
    const water = makeTransaction(Expense, 900, "2026-12-29", "water");
    const { covered, earlyBills } = coverOf([deposit], [rent, water]);
    expect(earlyBills).toEqual({ rent: 1100, water: 900 });
    expect(covered.map(({ amount, id }) => [id, amount])).toEqual([
      ["water", 900],
      ["rent", 1100],
    ]);
  });

  it("covers none from what the Ledger has invested", () => {
    expect(coverOf([deposit], [rent], 500).earlyBills).toEqual({ rent: 500 });
  });

  it("covers it from a deposit of the same day, over the cap too", () => {
    const sameDay = makeTransaction(Deposit, 2000, "2026-12-30");
    expect(coverOf([sameDay], [rent], 500).earlyBills).toEqual({ rent: 1500 });
  });

  it("covers nothing in a Ledger already overspent", () => {
    const spent = makeTransaction(Expense, 2100, "2026-12-02");
    expect(coverOf([deposit, spent], [rent])).toEqual({
      covered: [],
      earlyBills: { rent: 0 },
    });
  });
});
