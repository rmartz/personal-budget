import { describe, expect, it } from "vitest";

import {
  editLedgerRecordIn,
  type LedgerRecordEdit,
} from "@/lib/budgets/budget-edit";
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
const NOW = new Date("2026-03-12T12:00:00Z");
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

/** Fuel as stored after `edit`, with these transactions. */
function fuelAfter(
  edit: LedgerRecordEdit,
  transactions: BudgetLedgerTransaction[],
) {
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
    edit,
    TODAY,
    NOW,
  );
  return firebaseToBudgetLedgerSavingsGoal(
    "fuel",
    "ledger",
    data?.budgetLedgerSavingsGoals?.["ledger"]?.["fuel"],
  );
}

describe("editLedgerRecordIn (#1068)", () => {
  const saved = makeDeposit("2026-03-01", 100);

  it("rewrites a new budget's history when its amount is lowered", () => {
    expect(
      fuelAfter({ monthlyAmount: 40 }, [saved]).priorSettings,
    ).toBeUndefined();
  });

  it("lowers a new budget's cap only from today", () => {
    expect(
      fuelAfter({ monthlyAmount: 40, targetAmount: 40 }, [saved]).priorSettings,
    ).toEqual({
      [TODAY]: { monthlyAmount: 40, priority: 2, targetAmount: 300 },
    });
  });

  it("lowers a new budget's opening to its lower amount", () => {
    expect(
      fuelAfter({ monthlyAmount: 40, targetAmount: 40 }, [saved]).openingAmount,
    ).toBe(40);
  });

  it("leaves what the opening didn't take free", () => {
    const { unassigned } = computeLedgerGoalFunding(
      [roof, fuelAfter({ monthlyAmount: 40, targetAmount: 40 }, [saved])],
      [saved],
    );
    // The roof was created before any money came in, so all $100 was free:
    // fuel opens with $40 and $60 stays free.
    expect(unassigned).toBe(60);
  });

  it("lowers a budget spent from only from today", () => {
    const spent = makeExpense("2026-03-11", 20, { goalId: "fuel" });
    expect(
      fuelAfter({ monthlyAmount: 40, targetAmount: 40 }, [saved, spent])
        .priorSettings?.[TODAY]?.targetAmount,
    ).toBe(300);
  });

  it("raises a new budget's cap only from today", () => {
    expect(
      fuelAfter({ targetAmount: 400 }, [saved]).priorSettings?.[TODAY]
        ?.targetAmount,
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
        NOW,
      ),
    ).toBeUndefined();
  });

  it("lowers a new budget's opening to its lower monthly amount", () => {
    expect(fuelAfter({ monthlyAmount: 40 }, [saved]).openingAmount).toBe(40);
  });

  it("rewrites a new budget's history when its monthly amount is lowered", () => {
    expect(
      fuelAfter({ monthlyAmount: 40 }, [saved]).priorSettings,
    ).toBeUndefined();
  });

  it("lowers a budget spent from's monthly amount only from today", () => {
    const spent = makeExpense("2026-03-11", 20, { goalId: "fuel" });
    expect(
      fuelAfter({ monthlyAmount: 40 }, [saved, spent]).priorSettings?.[TODAY]
        ?.monthlyAmount,
    ).toBe(60);
  });

  it("leaves what a lower monthly amount didn't take free", () => {
    const { unassigned } = computeLedgerGoalFunding(
      [roof, fuelAfter({ monthlyAmount: 40 }, [saved])],
      [saved],
    );
    expect(unassigned).toBe(60);
  });

  it("accepts a carryover cap below the monthly amount (#1156)", () => {
    const data = editLedgerRecordIn(
      {
        budgetLedgerSavingsGoals: {
          ledger: { fuel: budgetLedgerSavingsGoalToFirebase(fuel) },
        },
      },
      "ledger",
      "fuel",
      { targetAmount: 40 },
      TODAY,
      NOW,
    );
    expect(
      data?.budgetLedgerSavingsGoals?.["ledger"]?.["fuel"]?.targetAmount,
    ).toBe(40);
  });

  it("limits an earlier setting that had no monthly amount", () => {
    const unlimitedBefore = {
      ...fuel,
      priorSettings: { "2026-03-11": { priority: 2, targetAmount: 300 } },
    };
    const data = editLedgerRecordIn(
      {
        budgetLedgerSavingsGoals: {
          ledger: { fuel: budgetLedgerSavingsGoalToFirebase(unlimitedBefore) },
        },
      },
      "ledger",
      "fuel",
      { monthlyAmount: 40 },
      TODAY,
      NOW,
    );
    expect(
      firebaseToBudgetLedgerSavingsGoal(
        "fuel",
        "ledger",
        data?.budgetLedgerSavingsGoals?.["ledger"]?.["fuel"],
      ).priorSettings?.["2026-03-11"]?.monthlyAmount,
    ).toBe(40);
  });

  it("lowers a budget created in a closed month only from today", () => {
    const lastMonth = { ...fuel, createdAt: "2026-02-27" };
    const data = editLedgerRecordIn(
      {
        budgetLedgerSavingsGoals: {
          ledger: { fuel: budgetLedgerSavingsGoalToFirebase(lastMonth) },
        },
      },
      "ledger",
      "fuel",
      { monthlyAmount: 40 },
      TODAY,
      NOW,
    );
    expect(
      firebaseToBudgetLedgerSavingsGoal(
        "fuel",
        "ledger",
        data?.budgetLedgerSavingsGoals?.["ledger"]?.["fuel"],
      ).priorSettings?.[TODAY]?.monthlyAmount,
    ).toBe(60);
  });
});
