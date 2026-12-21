import { describe, expect, it } from "vitest";

import { editLedgerRecordIn } from "@/lib/budgets/budget-edit";
import {
  type BudgetLedgerTransaction,
  budgetLedgerTransactionToFirebase,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const TODAY = "2026-03-12";
const fuel = makeGoal({
  id: "fuel",
  priority: 2,
  refills: true,
  targetAmount: 300,
  monthlyAmount: 60,
  openingAmount: 60,
  createdAt: "2026-03-10",
});
const roof = makeGoal({
  id: "roof",
  priority: 1,
  targetAmount: 1000,
  createdAt: "2026-03-05",
});

/** Fuel as stored after setting its cap to `cap`, with these transactions. */
function fuelAfterCap(cap: number, transactions: BudgetLedgerTransaction[]) {
  const data = editLedgerRecordIn(
    {
      budgetLedgerSavingsGoals: {
        ledger: {
          fuel: budgetLedgerSavingsGoalToFirebase(fuel),
          roof: budgetLedgerSavingsGoalToFirebase(roof),
        },
      },
      budgetLedgerTransactions: {
        ledger: Object.fromEntries(
          transactions.map((tx) => [
            tx.id,
            budgetLedgerTransactionToFirebase(tx),
          ]),
        ),
      },
    },
    "ledger",
    "fuel",
    { targetAmount: cap },
    TODAY,
  );
  return firebaseToBudgetLedgerSavingsGoal(
    "fuel",
    "ledger",
    data?.budgetLedgerSavingsGoals?.["ledger"]?.["fuel"],
  );
}

describe("editLedgerRecordIn (#1068)", () => {
  const saved = makeDeposit("2026-03-01", 100);

  it("rewrites a new budget's history when its cap is lowered", () => {
    expect(fuelAfterCap(40, [saved]).priorSettings).toBeUndefined();
  });

  it("lowers a new budget's opening to its lower cap", () => {
    expect(fuelAfterCap(40, [saved]).openingAmount).toBe(40);
  });

  it("leaves what the opening didn't take free", () => {
    const { unassigned } = computeLedgerGoalFunding(
      [roof, fuelAfterCap(40, [saved])],
      [saved],
    );
    // The roof was created before any money came in, so all $100 was free:
    // fuel opens with $40 and $60 stays free.
    expect(unassigned).toBe(60);
  });

  it("lowers a budget spent from only from today", () => {
    const spent = makeExpense("2026-03-11", 20, { goalId: "fuel" });
    expect(
      fuelAfterCap(40, [saved, spent]).priorSettings?.[TODAY]?.targetAmount,
    ).toBe(300);
  });

  it("raises a new budget's cap only from today", () => {
    expect(
      fuelAfterCap(400, [saved]).priorSettings?.[TODAY]?.targetAmount,
    ).toBe(300);
  });

  it("edits nothing once the budget is gone", () => {
    expect(
      editLedgerRecordIn(
        { budgetLedgerSavingsGoals: { ledger: {} } },
        "ledger",
        "fuel",
        { targetAmount: 40 },
        TODAY,
      ),
    ).toBeUndefined();
  });
});
