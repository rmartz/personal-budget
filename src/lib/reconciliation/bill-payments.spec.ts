import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type {
  BudgetLedgerSavingsGoal,
  SavingsGoalBill,
} from "@/lib/firebase/schema/savings-goals";
import {
  ledgerBillPayments,
  nearbyBillPayments,
} from "@/lib/reconciliation/bill-payments";

function bill(
  part: Partial<SavingsGoalBill> = {},
  record: Partial<BudgetLedgerSavingsGoal> = {},
): BudgetLedgerSavingsGoal {
  return {
    bill: { nextDueOn: "2027-03-20", ...part },
    closedPeriods: [],
    cadence: { anchorOn: "2026-12-20", every: 1, unit: "month" },
    createdAt: "2026-12-01",
    id: "electric",
    ledgerId: "home",
    name: "Electric",
    periodAmount: 120,
    priority: 1,
    purchases: [],
    refills: true,
    ...record,
  };
}

function paid(
  date: string,
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    amount: 120,
    billDueOn: date,
    createdAt: new Date("2026-12-01T12:00:00.000Z"),
    date,
    description: "Electric payment",
    goalId: "electric",
    id: `electric_${date}`,
    ledgerId: "home",
    order: "V",
    type: BudgetLedgerTransactionType.Expense,
    ...overrides,
  };
}

function paymentsOf(
  transactions: BudgetLedgerTransaction[],
  goals = [bill()],
  cards = [{ id: "rewards" }],
) {
  return ledgerBillPayments({
    cards,
    goals,
    ledgers: [{ id: "home", name: "Home" }],
    month: "2026-12",
    transactions,
  });
}

describe("ledgerBillPayments", () => {
  it("reads a payment with what its Bill says", () => {
    expect(
      paymentsOf(
        [paid("2026-12-20", { estimated: true })],
        [bill({ payingAccountId: "checking" })],
      ),
    ).toEqual([
      {
        amount: 120,
        billId: "electric",
        date: "2026-12-20",
        estimated: true,
        id: "electric_2026-12-20",
        isBillDeleted: false,
        isFixed: false,
        ledgerId: "home",
        ledgerName: "Home",
        name: "Electric",
        payingAccountId: "checking",
      },
    ]);
  });

  it("goes by the day a payment was moved to, not the day it was due", () => {
    expect(
      paymentsOf([
        paid("2026-12-31", { date: "2027-01-02" }),
        paid("2027-01-01", { date: "2026-12-30" }),
      ]).map(({ date }) => date),
    ).toEqual(["2026-12-30"]);
  });

  it("reads the month from its 1st through its last day", () => {
    expect(
      paymentsOf(
        ["2026-11-30", "2026-12-01", "2026-12-31", "2027-01-01"].map((date) =>
          paid(date),
        ),
      ).map(({ date }) => date),
    ).toEqual(["2026-12-01", "2026-12-31"]);
  });

  it("leaves out an expense that isn't a Bill's payment", () => {
    expect(paymentsOf([paid("2026-12-20", { billDueOn: undefined })])).toEqual(
      [],
    );
  });

  it("leaves out a payment charged to a card", () => {
    expect(
      paymentsOf([paid("2026-12-20")], [bill({ cardId: "rewards" })]),
    ).toEqual([]);
  });

  it("counts a Bill charged to a card that is gone", () => {
    expect(
      paymentsOf([paid("2026-12-20")], [bill({ cardId: "gone" })]),
    ).toHaveLength(1);
  });

  it("keeps a deleted Bill's payment, saying the Bill is gone", () => {
    expect(
      paymentsOf(
        [paid("2026-12-20")],
        [bill({}, { deletedAt: "2026-12-22" })],
      ).map(({ isBillDeleted }) => isBillDeleted),
    ).toEqual([true]);
  });

  it("names a payment whose Bill can't be read by its description", () => {
    expect(paymentsOf([paid("2026-12-20")], [])[0]?.name).toBe(
      "Electric payment",
    );
  });
});

describe("nearbyBillPayments (#1360)", () => {
  it("takes the month before and the next month's first 5 days", () => {
    expect(
      nearbyBillPayments({
        cards: [],
        goals: [bill()],
        ledgers: [{ id: "home", name: "Home" }],
        month: "2027-01",
        transactions: [
          "2026-11-30",
          "2026-12-01",
          "2026-12-31",
          "2027-01-01",
          "2027-01-31",
          "2027-02-01",
          "2027-02-05",
          "2027-02-06",
        ].map((date) => paid(date)),
      }).map(({ date, due }) => [date, due]),
    ).toEqual([
      ["2026-12-01", "before"],
      ["2026-12-31", "before"],
      ["2027-02-01", "after"],
      ["2027-02-05", "after"],
    ]);
  });
});
