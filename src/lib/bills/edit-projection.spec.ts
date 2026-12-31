import { describe, expect, it } from "vitest";

import { billRowFactsById } from "@/lib/bills/bill-row";
import { projectedFromAfterEdit } from "@/lib/bills/edit-projection";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  splitBudgets,
} from "@/lib/firebase/schema/savings-goals";
import { withGoalFunding } from "@/lib/funded-savings-goals";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import { withSettingsRecorded } from "@/lib/goal-settings";
import type { Cadence } from "@/lib/schedule";

const monthlyOn = (anchorOn: string): Cadence => ({
  anchorOn,
  every: 1,
  unit: "month",
});

/** A $100 monthly Bill due on the 1st, its Dec 1 payment written. */
function rent() {
  const bill = makeGoal({
    bill: { isFixed: true, nextDueOn: "2027-01-01" },
    cadence: monthlyOn("2026-10-01"),
    createdAt: "2026-10-01",
    id: "rent",
    periodAmount: 100,
    refills: true,
  });
  delete bill.targetAmount;
  return bill;
}

const PAID_DEC_1 = {
  cents: 10_000,
  date: "2026-12-01",
  dueOn: "2026-12-01",
};

describe("projectedFromAfterEdit (#1291)", () => {
  // Moved on Dec 15 to the 20th: December pays Dec 1 and Dec 20.
  it("takes off the old schedule's payment this month", () => {
    expect(
      projectedFromAfterEdit(
        rent(),
        { heldBeforeAmount: 0, paidThisMonth: [PAID_DEC_1] },
        { cadence: monthlyOn("2026-10-20"), periodAmount: 100 },
        "2026-12-15",
      ),
    ).toBe(-100);
  });

  it("is the amount held before for the same schedule", () => {
    expect(
      projectedFromAfterEdit(
        rent(),
        { heldBeforeAmount: 40, paidThisMonth: [PAID_DEC_1] },
        { cadence: monthlyOn("2026-10-01"), periodAmount: 100 },
        "2026-12-15",
      ),
    ).toBe(40);
  });

  // At $50 a month it would have held nothing over from November. A $100
  // payment made keeps the $100 that paid it, $50 more than the new amount.
  it.each([
    ["gives back what a lower amount leaves over", [], 0],
    ["counts what it paid at the old amount", [PAID_DEC_1], 0],
  ])("%s", (_, paidThisMonth, expected) => {
    expect(
      projectedFromAfterEdit(
        rent(),
        { heldBeforeAmount: 100, paidThisMonth },
        { cadence: monthlyOn("2026-10-01"), periodAmount: 50 },
        "2026-12-15",
      ),
    ).toBe(expected);
  });
});

// The hint the dialog shows before saving, against the row's after it.
describe("projectedFromAfterEdit against the saved Bill's replay", () => {
  const TODAY = "2026-12-15";
  const factsOf = (
    bill: BudgetLedgerSavingsGoal,
    transactions: BudgetLedgerTransaction[],
  ) => {
    const { budgets } = splitBudgets(
      withGoalFunding([bill], transactions, TODAY),
    );
    const facts = billRowFactsById(budgets, {}, transactions, TODAY).get(
      "rent",
    );
    if (facts === undefined) throw new Error("No facts for the Bill");
    return facts;
  };
  const pay = (date: string) =>
    makeExpense(date, 100, { billDueOn: date, goalId: "rent", id: date });

  it.each([
    ["a lower amount", { cadence: monthlyOn("2026-10-01"), periodAmount: 40 }],
    [
      "a raised amount",
      { cadence: monthlyOn("2026-10-01"), periodAmount: 250 },
    ],
    ["a new schedule", { cadence: monthlyOn("2026-10-20"), periodAmount: 60 }],
  ])("matches for %s", (_, edit) => {
    const before = [makeDeposit("2026-10-01", 1000), pay("2026-11-01")];
    for (const payments of [[], [pay("2026-12-01")], [pay(TODAY)]]) {
      const transactions = [...before, ...payments];
      const hint = projectedFromAfterEdit(
        rent(),
        factsOf(rent(), transactions),
        edit,
        TODAY,
      );
      const saved = withSettingsRecorded(rent(), { ...rent(), ...edit }, TODAY);
      expect(hint).toBe(factsOf(saved, transactions).projectedFromAmount);
    }
  });
});
