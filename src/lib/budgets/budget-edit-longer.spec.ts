import { describe, expect, it } from "vitest";

import {
  editLedgerRecordIn,
  type LedgerRecordEdit,
} from "@/lib/budgets/budget-edit";
import { weeksCadence } from "@/lib/budgets/budget-repeat";
import { budgetLedgerTransactionToFirebase } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
  type FirebaseBudgetLedgerSavingsGoal,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const TODAY = "2027-03-10";
const NOW = new Date("2027-03-10T12:00:00Z");
const A_YEAR = { amount: 1200, months: 12 } as const;

const monthly = makeGoal({
  createdAt: "2027-03-05",
  id: "travel",
  ledgerId: "ledger",
  monthlyAmount: 100,
  openingAmount: 100,
  refills: true,
  targetAmount: 50,
});
const yearly = { ...monthly, longerPeriod: A_YEAR };

/** What is stored after `edit`; spent from, unless it `isNew`. */
function storedAfter(
  stored: object,
  edit: LedgerRecordEdit,
  isNew = false,
): unknown {
  const transactions = [
    makeDeposit("2027-03-01", 900),
    ...(isNew ? [] : [makeExpense("2027-03-09", 20, { goalId: "travel" })]),
  ];
  const data = editLedgerRecordIn(
    {
      budgetLedgerSavingsGoals: {
        // May be one the types rule out, as a stored record can be.
        ledger: { travel: stored as FirebaseBudgetLedgerSavingsGoal },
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
    "travel",
    edit,
    TODAY,
    NOW,
  );
  return data?.budgetLedgerSavingsGoals?.["ledger"]?.["travel"];
}

/** `record` read back after `edit`; spent from, unless it `isNew`. */
function edited(
  record: BudgetLedgerSavingsGoal,
  edit: LedgerRecordEdit,
  isNew = false,
): BudgetLedgerSavingsGoal {
  return firebaseToBudgetLedgerSavingsGoal(
    "travel",
    "ledger",
    storedAfter(budgetLedgerSavingsGoalToFirebase(record), edit, isNew),
  );
}

describe("editLedgerRecordIn — a Budget's longer period (#1392)", () => {
  // The replay reads only these, so with none changed no money moves.
  it("changes nothing else at the same monthly amount", () => {
    expect(
      edited(monthly, { longerPeriod: A_YEAR, monthlyAmount: 100 }),
    ).toEqual(edited(yearly, {}));
  });

  it("records no earlier setting at the same monthly amount", () => {
    expect(
      edited(monthly, { longerPeriod: A_YEAR, monthlyAmount: 100 })
        .priorSettings,
    ).toBeUndefined();
  });

  it("is dropped by an edit of the monthly amount alone", () => {
    expect(edited(yearly, { monthlyAmount: 100 }).longerPeriod).toBeUndefined();
  });

  it("is dropped by a cadence", () => {
    expect(
      edited(yearly, {
        cadence: weeksCadence(1, "2027-03-08", TODAY),
        periodAmount: 30,
      }).longerPeriod,
    ).toBeUndefined();
  });

  it("is kept by an edit of the name", () => {
    expect(edited(yearly, { name: "Trips" }).longerPeriod).toEqual(A_YEAR);
  });

  it("follows a lower amount on a Budget still new", () => {
    const longerPeriod = { amount: 600, months: 12 } as const;
    expect(
      edited(yearly, { longerPeriod, monthlyAmount: 50 }, true),
    ).toMatchObject({ longerPeriod, monthlyAmount: 50, openingAmount: 50 });
  });

  it("replaces a cadence on a Budget still new", () => {
    const weekly: BudgetLedgerSavingsGoal = {
      ...monthly,
      cadence: weeksCadence(1, "2027-03-01", "2027-03-05"),
      periodAmount: 30,
    };
    delete weekly.monthlyAmount;
    const after = edited(
      weekly,
      { longerPeriod: A_YEAR, monthlyAmount: 100 },
      true,
    );
    expect(after).toMatchObject({ longerPeriod: A_YEAR, monthlyAmount: 100 });
    expect(after.cadence).toBeUndefined();
  });

  it.each([
    ["doesn't match the monthly amount", { amount: 600, months: 12 }],
    ["has a length this version doesn't know", { amount: 400, months: 4 }],
  ])("is removed by the next save when it %s", (_, longerPeriod) => {
    const stored = {
      ...budgetLedgerSavingsGoalToFirebase(monthly),
      longerPeriod,
    };
    expect(storedAfter(stored, { name: "Trips" })).not.toHaveProperty(
      "longerPeriod",
    );
  });
});
