import { describe, expect, it } from "vitest";

import { billRowFacts } from "@/lib/bills/bill-row";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const LEDGER = {};
const TODAY = "2027-01-10";

function makeFundedBill(overrides: Partial<FundedBudget> = {}): FundedBudget {
  const bill = {
    ...makeGoal({
      bill: { nextDueOn: "2027-02-01" },
      cadence: { anchorOn: "2027-01-20", every: 1, unit: "month" },
      id: "rent",
      periodAmount: 500,
      refills: true,
    }),
    fundedAmount: 300,
    owedAmount: 0,
    refills: true as const,
    ...overrides,
  };
  delete bill.targetAmount;
  return bill;
}

const payment = (date: string, amount = 500) =>
  makeExpense(date, amount, {
    billDueOn: date,
    goalId: "rent",
    id: `rent_${date}`,
  });

describe("billRowFacts (#1291)", () => {
  it("reads the next payment that hasn't posted", () => {
    const facts = billRowFacts(
      makeFundedBill(),
      LEDGER,
      [payment("2027-01-20", 480)],
      TODAY,
    );
    expect(facts.nextPayment).toEqual({
      amount: 480,
      dueOn: "2027-01-20",
      estimated: false,
    });
  });

  it("is amber only when the payment takes the Ledger's cash below zero", () => {
    const short = billRowFacts(
      makeFundedBill(),
      LEDGER,
      [makeDeposit("2027-01-01", 300), payment("2027-01-20")],
      TODAY,
    );
    const covered = billRowFacts(
      makeFundedBill(),
      LEDGER,
      [makeDeposit("2027-01-01", 900), payment("2027-01-20")],
      TODAY,
    );
    expect(short.overdraws).toBe(true);
    expect(covered.overdraws).toBe(false);
  });

  it("holds what it collected, less its posted payments", () => {
    const facts = billRowFacts(
      makeFundedBill({ fundedAmount: 800 }),
      LEDGER,
      [payment("2027-01-05"), payment("2027-01-20")],
      TODAY,
    );
    expect(facts.heldAmount).toBe(300);
    expect(facts.heldNextMonthAmount).toBe(-200);
  });
});
