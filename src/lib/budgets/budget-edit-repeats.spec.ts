import { describe, expect, it } from "vitest";

import {
  editLedgerRecordIn,
  type LedgerRecordEdit,
} from "@/lib/budgets/budget-edit";
import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import {
  type BudgetLedgerTransaction,
  budgetLedgerTransactionToFirebase,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import type { Cadence } from "@/lib/schedule";

const TODAY = "2027-03-10";
const NOW = new Date("2027-03-10T12:00:00Z");
// Mondays.
const WEEKLY = weeksCadence(1, "2027-03-08", TODAY);
const spent = makeExpense("2027-03-09", 20, { goalId: "food" });

const monthly = makeGoal({
  id: "food",
  ledgerId: "ledger",
  refills: true,
  targetAmount: 50,
  monthlyAmount: 400,
  openingAmount: 400,
  createdAt: "2027-01-05",
});

/** `record` as stored after `edit`, or undefined when it is refused. */
function edited(
  record: BudgetLedgerSavingsGoal,
  edit: LedgerRecordEdit,
  transactions: BudgetLedgerTransaction[] = [makeDeposit("2027-01-01", 900)],
): BudgetLedgerSavingsGoal | undefined {
  const data = editLedgerRecordIn(
    {
      budgetLedgerSavingsGoals: {
        ledger: { food: budgetLedgerSavingsGoalToFirebase(record) },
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
    "food",
    edit,
    TODAY,
    NOW,
  );
  const stored = data?.budgetLedgerSavingsGoals?.["ledger"]?.["food"];
  // Reads it back, so a record the app couldn't read fails here.
  return stored === undefined
    ? undefined
    : firebaseToBudgetLedgerSavingsGoal("food", "ledger", stored);
}

function makeWeekly(
  overrides: Partial<BudgetLedgerSavingsGoal> = {},
): BudgetLedgerSavingsGoal {
  const weekly = {
    ...monthly,
    cadence: WEEKLY,
    periodAmount: 100,
    ...overrides,
  };
  delete weekly.monthlyAmount;
  return weekly;
}

describe("editLedgerRecordIn — how often a Budget repeats (#1307)", () => {
  it("replaces the monthly amount with a cadence from today", () => {
    const after = edited(monthly, { cadence: WEEKLY, periodAmount: 100 });
    expect(after).toMatchObject({ cadence: WEEKLY, periodAmount: 100 });
    expect(after?.monthlyAmount).toBeUndefined();
  });

  it("keeps the monthly amount for the days before today", () => {
    expect(
      edited(monthly, { cadence: WEEKLY, periodAmount: 100 })?.priorSettings,
    ).toEqual({
      [TODAY]: { monthlyAmount: 400, priority: 1, targetAmount: 50 },
    });
  });

  it("replaces a cadence with a monthly amount from today", () => {
    const after = edited(makeWeekly(), { monthlyAmount: 400 });
    expect(after?.monthlyAmount).toBe(400);
    expect(after?.cadence).toBeUndefined();
    expect(after?.priorSettings?.[TODAY]?.cadence).toEqual(WEEKLY);
  });

  it("changes nothing when the same schedule is saved again", () => {
    const stored = makeWeekly({
      cadence: weeksCadence(1, "2027-01-04", "2027-01-05"),
    });
    expect(edited(stored, { cadence: WEEKLY, periodAmount: 100 })).toEqual(
      stored,
    );
  });

  it("changes nothing when 2 weeks are saved again from the current start", () => {
    const stored = makeWeekly({
      cadence: weeksCadence(2, "2027-01-04", "2027-01-05"),
    });
    const cadence = weeksCadence(2, "2027-03-01", TODAY);
    expect(edited(stored, { cadence, periodAmount: 100 })).toEqual(stored);
  });

  it("restores the schedule when it is changed and back on one day", () => {
    const stored = makeWeekly({
      cadence: weeksCadence(1, "2027-01-04", "2027-01-05"),
    });
    const changed = edited(stored, { monthlyAmount: 400 });
    if (changed === undefined) throw new Error("Not saved");
    expect(
      edited(changed, { cadence: WEEKLY, periodAmount: 100 })?.cadence,
    ).toEqual(stored.cadence);
  });

  it("refuses two days that are both February's last", () => {
    expect(() =>
      edited(monthly, {
        cadence: twiceMonthlyCadence(28, 31, TODAY),
        periodAmount: 100,
      }),
    ).toThrow(RangeError);
  });

  it("saves a $0 cap", () => {
    expect(edited(makeWeekly(), { targetAmount: 0 })?.targetAmount).toBe(0);
  });

  it("refuses a slower cadence", () => {
    const quarterly: Cadence = {
      anchorOn: "2027-01-01",
      every: 3,
      unit: "month",
    };
    expect(() =>
      edited(monthly, { cadence: quarterly, periodAmount: 100 }),
    ).toThrow(RangeError);
  });

  it("renames a Budget stored with a slower cadence", () => {
    const quarterly = makeWeekly({
      cadence: { anchorOn: "2027-01-01", every: 3, unit: "month" },
    });
    expect(edited(quarterly, { name: "Meals" })?.name).toBe("Meals");
  });
});

describe("editLedgerRecordIn — a new Budget's cadence (#1307)", () => {
  // Added on Thursday March 4: 4 weeks after its first, and April's buffer.
  const created = makeWeekly({
    cadence: weeksCadence(1, "2027-03-01", "2027-03-04"),
    createdAt: "2027-03-04",
    openingAmount: 5000,
    periodAmount: 1000,
  });

  it("opens with less, as if it had been created with a lower amount", () => {
    const after = edited(created, { periodAmount: 100 });
    // March's 5 weeks from the 1st, and April's buffer.
    expect(after?.openingAmount).toBe(551.8);
    expect(after?.priorSettings).toBeUndefined();
  });

  it("keeps its history once it has been spent from", () => {
    expect(
      edited(created, { periodAmount: 100 }, [
        makeDeposit("2027-03-01", 6000),
        spent,
      ]),
    ).toMatchObject({
      openingAmount: 5000,
      priorSettings: { [TODAY]: { periodAmount: 1000 } },
    });
  });

  it("gives a new schedule periods back to the day it was created", () => {
    const after = edited(created, {
      cadence: weeksCadence(2, "2027-03-10", TODAY),
      periodAmount: 100,
    });
    expect(after?.cadence?.anchorOn).toBe("2027-02-24");
  });

  it("changes a new monthly Budget to a cheaper weekly one outright", () => {
    const after = edited(
      { ...monthly, createdAt: "2027-03-04", openingAmount: 900 },
      { cadence: WEEKLY, periodAmount: 100 },
    );
    expect(after?.priorSettings).toBeUndefined();
    expect(after?.openingAmount).toBe(551.8);
  });

  it("lowers a monthly amount that replaced a weekly one", () => {
    const { cadence, periodAmount, ...rest } = created;
    const after = edited(
      {
        ...rest,
        monthlyAmount: 6000,
        priorSettings: {
          "2027-03-06": {
            priority: rest.priority,
            ...(cadence !== undefined ? { cadence } : {}),
            ...(periodAmount !== undefined ? { periodAmount } : {}),
          },
        },
      },
      { monthlyAmount: 4000 },
    );
    expect(after?.monthlyAmount).toBe(4000);
  });

  it("keeps the weekly days when the lower monthly amount still asks for more", () => {
    const { cadence, periodAmount, ...rest } = created;
    const after = edited(
      {
        ...rest,
        monthlyAmount: 6000,
        priorSettings: {
          "2027-03-06": {
            priority: rest.priority,
            ...(cadence !== undefined ? { cadence } : {}),
            ...(periodAmount !== undefined ? { periodAmount } : {}),
          },
        },
      },
      { monthlyAmount: 5500 },
    );
    expect(after?.priorSettings?.["2027-03-06"]).toMatchObject({
      periodAmount: 1000,
    });
  });
});
