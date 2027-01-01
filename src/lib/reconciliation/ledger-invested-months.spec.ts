import { describe, expect, it } from "vitest";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { ledgerInvestedMonths } from "@/lib/reconciliation/ledger-invested-months";
import { makeTransaction } from "@/server/data/ledger-figures-tests/fixtures";

const { Deposit, Expense } = BudgetLedgerTransactionType;

const monthsOf = (transactions: ReturnType<typeof makeTransaction>[]) =>
  ledgerInvestedMonths({
    before: "2027-03-01",
    ledgers: [{ cashCap: 500, id: "home" }],
    since: "2027-01",
    transactions,
  });

describe("ledgerInvestedMonths", () => {
  it("lists what each month called for, from the first one on", () => {
    expect(
      monthsOf([
        makeTransaction(Deposit, 1500, "2026-12-01"),
        makeTransaction(Expense, 800, "2027-01-10"),
        makeTransaction(Deposit, 800, "2027-02-01"),
        makeTransaction(Expense, 900, "2027-03-01"),
      ]),
    ).toEqual([
      { called: -300, invested: 700, month: "2027-01" },
      { called: 300, invested: 1000, month: "2027-02" },
    ]);
  });

  it("leaves out a later month that changed nothing invested", () => {
    expect(
      monthsOf([
        makeTransaction(Deposit, 1500, "2026-12-01"),
        makeTransaction(Expense, 100, "2027-02-01"),
      ]),
    ).toEqual([{ called: 0, invested: 1000, month: "2027-01" }]);
  });

  it("calls for nothing when a starting balance comes in invested", () => {
    expect(
      monthsOf([
        makeTransaction(Deposit, 1500, "2027-01-01", {
          investedAmount: 1000,
          kind: "startingBalance",
        }),
      ]),
    ).toEqual([{ called: 0, invested: 1000, month: "2027-01" }]);
  });
});
