import { describe, expect, it, vi } from "vitest";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

import { computeMonthlyDepositRate } from "../goal-funding";
import { makeTransaction, REF_DATE } from "./fixtures";

// Transactions don't record their goal until #754, so stand in for its link:
// the transaction with id "tx-goal" is a goal purchase.
vi.mock("@/lib/ledgers/goal-purchase", () => ({
  isGoalPurchase: (tx: { id: string }) => tx.id === "tx-goal",
}));

function makeExpense(id: string, amount: number, date: string) {
  return makeTransaction({
    amount,
    date,
    id,
    order: "l",
    type: BudgetLedgerTransactionType.Expense,
  });
}

describe("computeMonthlyDepositRate — goal purchases", () => {
  it("leaves a same-day goal purchase out of the rate", () => {
    // Jan: $600 in and a $100 goal purchase. $600 over 5 months → $120/month.
    const transactions = [
      makeTransaction({ amount: 600, date: "2025-01-02" }),
      makeExpense("tx-goal", 100, "2025-01-02"),
    ];
    expect(computeMonthlyDepositRate(transactions, REF_DATE)).toBe(120);
  });

  it("nets a same-day expense that is not a goal purchase", () => {
    // Jan: $600 in and a $100 bill. $500 over 5 months → $100/month.
    const transactions = [
      makeTransaction({ amount: 600, date: "2025-01-02" }),
      makeExpense("tx-bill", 100, "2025-01-02"),
    ];
    expect(computeMonthlyDepositRate(transactions, REF_DATE)).toBe(100);
  });

  it("starts the window on a day a goal purchase would have netted negative", () => {
    // Jan 2: $100 in and a $150 goal purchase still adds $100, so the window
    // starts in January. The purchase leaves cash at -$50, so Mar 2's $260
    // repays that first and adds $210. $310 over 5 months.
    const transactions = [
      makeTransaction({ amount: 100, date: "2025-01-02" }),
      makeExpense("tx-goal", 150, "2025-01-02"),
      makeTransaction({ amount: 260, date: "2025-03-02", id: "tx-2" }),
    ];
    expect(computeMonthlyDepositRate(transactions, REF_DATE)).toBe(62);
  });

  it("counts the cap room a goal purchase frees for later deposits", () => {
    // Cap $1,000. Jan fills cash; a Feb goal purchase spends $800 of it, so
    // Mar's $500 stays in cash. $1,500 over 5 months → $300/month.
    const transactions = [
      makeTransaction({ amount: 1000, date: "2025-01-02" }),
      makeExpense("tx-goal", 800, "2025-02-02"),
      makeTransaction({ amount: 500, date: "2025-03-02", id: "tx-2" }),
    ];
    expect(computeMonthlyDepositRate(transactions, REF_DATE, 1000)).toBe(300);
  });

  it("never treats a deposit as a goal purchase", () => {
    // A deposit linked to a goal (say, a refund) still counts.
    const transactions = [
      makeTransaction({ amount: 600, date: "2025-01-02", id: "tx-goal" }),
    ];
    expect(computeMonthlyDepositRate(transactions, REF_DATE)).toBe(120);
  });
});
