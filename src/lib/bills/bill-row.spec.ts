import { describe, expect, it } from "vitest";

import { fundingHint } from "@/lib/bills/bill-funding";
import { billRowFacts } from "@/lib/bills/bill-row";
import { calendarDayMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import { availableLedgerMoney } from "@/lib/ledgers/available-money";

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

  // The owner's case (#1340): a weekly $100 Bill due the day it was added, on
  // a Ledger with nothing free.
  describe("a payment the Ledger couldn't cover", () => {
    const gym = makeGoal({
      bill: { nextDueOn: "2027-01-17" },
      cadence: { anchorOn: TODAY, every: 1, unit: "week" },
      createdAt: TODAY,
      id: "rent",
      periodAmount: 100,
      refills: true,
    });
    delete gym.targetAmount;

    function figures(deposits: BudgetLedgerTransaction[], today: string) {
      const transactions = [payment(TODAY, 100), ...deposits];
      const funding = computeLedgerGoalFunding([gym], transactions);
      const facts = billRowFacts(
        makeFundedBill({ ...gym, fundedAmount: funding.funded["rent"] ?? 0 }),
        LEDGER,
        transactions,
        today,
      );
      return {
        free: availableLedgerMoney(funding),
        setAside: facts.heldAmount,
      };
    }

    it("shows nothing set aside, and takes the shortfall off the free money once", () => {
      expect(figures([], TODAY)).toEqual({ free: -100, setAside: 0 });
    });

    it("is repaid by a later deposit before anything is set aside", () => {
      expect(figures([makeDeposit("2027-01-11", 130)], "2027-01-11")).toEqual({
        free: 0,
        setAside: 30,
      });
    });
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
        cadence: { anchorOn: "2027-01-05", every: 1, unit: "month" },
        collected: [{ amount: 500, month: "2027-01" }],
        fundedAmount: 800,
        heldAtMonthStart: 300,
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
      heldAtMonthStart: 300,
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

  it("lists its payments since last month began, today included", () => {
    const { recentPayments } = billRowFacts(
      makeFundedBill(),
      LEDGER,
      [
        payment("2026-11-20", 100),
        payment("2026-12-20", 50),
        payment("2027-01-05", 30),
        payment(TODAY, 7),
      ],
      TODAY,
    );
    expect(recentPayments.map(({ cents }) => cents)).toEqual([5000, 3000, 700]);
  });
});
