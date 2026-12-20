import { describe, expect, it } from "vitest";

import { budgetChoiceFor } from "@/lib/budgets/budget-choice";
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
      budgetChoiceFor([food], makeTransaction({ goalId: "trip" })),
    ).toEqual({});
  });

  it("offers none to a transfer", () => {
    expect(
      budgetChoiceFor([food], makeTransaction({ transferId: "move" })),
    ).toEqual({});
  });

  it("offers none to a deposit", () => {
    expect(
      budgetChoiceFor(
        [food],
        makeTransaction({ type: BudgetLedgerTransactionType.Deposit }),
      ),
    ).toEqual({});
  });
});
