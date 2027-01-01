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
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const TODAY = "2026-03-12";
const NOW = new Date("2026-03-12T12:00:00Z");
const saved = makeDeposit("2026-03-01", 100);
const spent = makeExpense("2026-03-11", 20, { goalId: "fuel" });

const capped = makeGoal({
  id: "fuel",
  priority: 1,
  refills: true,
  targetAmount: 300,
  monthlyAmount: 60,
  openingAmount: 60,
  createdAt: "2026-03-10",
});
const uncapped = makeGoal({ ...capped, targetAmount: undefined });

/** What is stored for `record` after `edit`, with these transactions. */
function storedAfter(
  record: BudgetLedgerSavingsGoal,
  edit: LedgerRecordEdit,
  transactions: BudgetLedgerTransaction[] = [saved],
) {
  const data = editLedgerRecordIn(
    {
      budgetLedgerSavingsGoals: {
        ledger: { [record.id]: budgetLedgerSavingsGoalToFirebase(record) },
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
    record.id,
    edit,
    TODAY,
    NOW,
  );
  return data?.budgetLedgerSavingsGoals?.["ledger"]?.[record.id];
}

const read = (stored: unknown) =>
  firebaseToBudgetLedgerSavingsGoal("fuel", "ledger", stored);

describe("editLedgerRecordIn — a budget's cap removed or added (#1082)", () => {
  it("stores no cap once it is removed", () => {
    const stored = storedAfter(capped, { targetAmount: null });
    expect(Object.keys(stored ?? {})).not.toContain("targetAmount");
  });

  it("keeps the cap it had before today in its history", () => {
    const stored = storedAfter(capped, { targetAmount: null }, [saved, spent]);
    expect(read(stored).priorSettings?.[TODAY]?.targetAmount).toBe(300);
  });

  it("records a cap added to a budget spent from as none before today", () => {
    const stored = storedAfter(uncapped, { targetAmount: 200 }, [saved, spent]);
    expect(read(stored).priorSettings?.[TODAY]).toEqual({
      monthlyAmount: 60,
      priority: 1,
    });
  });

  it("records that a new budget had no cap when one is added, from today", () => {
    // It never takes what the budget has now, so no history is rewritten.
    const stored = storedAfter(uncapped, { targetAmount: 200 });
    expect(read(stored).priorSettings).toEqual({
      [TODAY]: { monthlyAmount: 60, priority: 1 },
    });
  });

  it("records the cap a new budget had when it is removed, from today", () => {
    const stored = storedAfter(capped, { targetAmount: null });
    expect(read(stored).priorSettings?.[TODAY]?.targetAmount).toBe(300);
  });

  it("adds a carryover cap below the monthly amount (#1156)", () => {
    // It limits only what carries over, so it may be smaller.
    expect(read(storedAfter(uncapped, { targetAmount: 40 })).targetAmount).toBe(
      40,
    );
  });

  it("refuses to leave a budget with neither a cap nor a monthly amount", () => {
    const legacy = makeGoal({ ...capped, monthlyAmount: undefined });
    expect(storedAfter(legacy, { targetAmount: null })).toBeUndefined();
  });

  it("refuses to take a goal's target away", () => {
    const roof = makeGoal({ id: "roof", targetAmount: 1000 });
    expect(storedAfter(roof, { targetAmount: null })).toBeUndefined();
  });
});
