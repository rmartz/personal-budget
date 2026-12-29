import { describe, expect, it } from "vitest";

import { budgetChoiceFor, spendTargets } from "@/lib/budgets/budget-choice";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

const food = { id: "food" };

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id: "tx",
    ledgerId: "ledger",
    type: BudgetLedgerTransactionType.Expense,
    date: "2026-03-20",
    amount: 12,
    description: "Lunch",
    createdAt: new Date("2026-03-20T12:00:00.000Z"),
    order: "V",
    ...overrides,
  };
}

describe("budgetChoiceFor", () => {
  it("offers the open budgets to a plain expense", () => {
    expect(budgetChoiceFor([food], makeTransaction())).toEqual({
      budgets: [food],
      initialBudgetId: undefined,
    });
  });

  it("starts from the open budget the expense was spent from", () => {
    expect(
      budgetChoiceFor([food], makeTransaction({ goalId: "food" }))
        .initialBudgetId,
    ).toBe("food");
  });

  it("offers none to a goal's purchase", () => {
    expect(
      budgetChoiceFor([food], makeTransaction({ goalId: "trip" })).budgets,
    ).toBeUndefined();
  });

  it("offers none to a Bill's payment, which stays on its Bill", () => {
    expect(
      budgetChoiceFor(
        [food],
        makeTransaction({ billDueOn: "2026-03-20", goalId: "food" }),
      ).budgets,
    ).toBeUndefined();
  });

  it("keeps the same starting budget while budgets load", () => {
    const spent = makeTransaction({ goalId: "food" });
    expect(budgetChoiceFor(undefined, spent).initialBudgetId).toBe(
      budgetChoiceFor([food], spent).initialBudgetId,
    );
  });

  it("offers no picker while budgets load", () => {
    expect(
      budgetChoiceFor(undefined, makeTransaction()).budgets,
    ).toBeUndefined();
  });

  it("offers none to a transfer", () => {
    expect(
      budgetChoiceFor([food], makeTransaction({ transferId: "move" })).budgets,
    ).toBeUndefined();
  });

  it("offers none to a deposit", () => {
    expect(
      budgetChoiceFor(
        [food],
        makeTransaction({ type: BudgetLedgerTransactionType.Deposit }),
      ).budgets,
    ).toBeUndefined();
  });
});

describe("spendTargets (#1291)", () => {
  it("leaves out the Bills", () => {
    const budgets = [
      { bill: { nextDueOn: "2027-01-01" }, id: "rent" },
      { id: "groceries" },
    ];
    expect(spendTargets(budgets).map((budget) => budget.id)).toEqual([
      "groceries",
    ]);
  });
});
