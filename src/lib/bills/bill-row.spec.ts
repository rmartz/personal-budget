import { describe, expect, it } from "vitest";

import { fundingHint } from "@/lib/bills/bill-funding";
import { billRowFacts } from "@/lib/bills/bill-row";
import { calendarDayMonth } from "@/lib/dates";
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

  it("is amber when the payment takes the Ledger's cash below zero", () => {
    const short = billRowFacts(
      makeFundedBill(),
      LEDGER,
      [makeDeposit("2027-01-01", 300), payment("2027-01-20")],
      TODAY,
    );
    expect(short.overdraws).toBe(true);
  });

  it("isn't amber for a payment due after next month", () => {
    const facts = billRowFacts(
      makeFundedBill(),
      LEDGER,
      [makeDeposit("2027-01-01", 300), payment("2027-03-20")],
      TODAY,
    );
    expect(facts.nextPayment.dueOn).toBe("2027-03-20");
    expect(facts.overdraws).toBe(false);
  });

  it("isn't amber when the Ledger's cash covers the payment", () => {
    const covered = billRowFacts(
      makeFundedBill(),
      LEDGER,
      [makeDeposit("2027-01-01", 900), payment("2027-01-20")],
      TODAY,
    );
    expect(covered.overdraws).toBe(false);
  });

  it("isn't amber when the Ledger is short before the payment", () => {
    const short = billRowFacts(
      makeFundedBill(),
      LEDGER,
      [makeExpense("2027-01-05", 100), payment("2027-01-20")],
      TODAY,
    );
    expect(short.overdraws).toBe(false);
  });

  it("holds what it collected, less its posted payments", () => {
    const facts = billRowFacts(
      makeFundedBill({ fundedAmount: 800 }),
      LEDGER,
      [payment("2027-01-05"), payment("2027-01-20")],
      TODAY,
    );
    expect(facts.heldAmount).toBe(300);
  });

  it("collects for next month what the replay set aside for it", () => {
    const facts = billRowFacts(
      makeFundedBill({
        collected: [
          { amount: 100, month: "2027-01" },
          { amount: 120, month: "2027-02" },
        ],
      }),
      LEDGER,
      [],
      TODAY,
    );
    expect(facts.collectingAmount).toBe(120);
  });

  it("starts the month from what it held before this month's allowance", () => {
    const facts = billRowFacts(
      makeFundedBill({
        collected: [{ amount: 500, month: "2027-01" }],
        fundedAmount: 800,
      }),
      LEDGER,
      [payment("2027-01-05")],
      TODAY,
    );
    expect(facts.projectedFromAmount).toBe(300);
  });

  // The UAT case: added with $300 set aside, before this month's deposit.
  it("projects a new Bill's allowance not yet collected as still to come", () => {
    const insurance = makeFundedBill({
      bill: { nextDueOn: "2027-03-03" },
      cadence: { anchorOn: "2027-03-03", every: 6, unit: "month" },
      fundedAmount: 300,
      periodAmount: 600,
    });
    const facts = billRowFacts(insurance, LEDGER, [], TODAY);
    expect(
      fundingHint(
        insurance.cadence!,
        600,
        facts.projectedFromAmount,
        calendarDayMonth(TODAY),
      ),
    ).toEqual({ amount: 100 });
  });
});
