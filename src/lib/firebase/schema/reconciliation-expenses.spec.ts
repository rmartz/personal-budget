import { describe, expect, it } from "vitest";

import {
  countsTowardTarget,
  firebaseToReconciliationExpense,
  reconciliationExpenseToFirebase,
} from "@/lib/firebase/schema/reconciliation-expenses";

describe("reconciliationExpenseToFirebase", () => {
  it("serializes all fields", () => {
    const result = reconciliationExpenseToFirebase({
      name: "Electric Bill",
      typicalAmount: 120,
    });
    expect(result).toEqual({
      name: "Electric Bill",
      typicalAmount: 120,
    });
  });

  it("writes no type", () => {
    const result = reconciliationExpenseToFirebase({
      cardId: "rewards",
      name: "Internet",
      typicalAmount: 60,
    });
    expect("type" in result).toBe(false);
  });
});

describe("countsTowardTarget", () => {
  it.each([
    [undefined, true],
    ["rewards", false],
  ])("for card %s is %s", (cardId, expected) => {
    expect(countsTowardTarget({ cardId })).toBe(expected);
  });
});

describe("an expense charged to a card", () => {
  it("round-trips its card", () => {
    const expense = {
      cardId: "rewards",
      name: "Streaming",
      typicalAmount: 15,
    };
    expect(
      firebaseToReconciliationExpense(
        "exp-1",
        reconciliationExpenseToFirebase(expense),
      ),
    ).toEqual({ id: "exp-1", ...expense });
  });
});

describe("an expense's paying account", () => {
  it("round-trips its paying account", () => {
    const expense = {
      name: "Rent",
      payingAccountId: "checking",
      typicalAmount: 1500,
    };
    expect(
      firebaseToReconciliationExpense(
        "rent",
        reconciliationExpenseToFirebase(expense),
      ),
    ).toEqual({ id: "rent", ...expense });
  });
});

describe("an expense's fixed setting", () => {
  it.each([true, false])("round-trips %s", (isFixed) => {
    const expense = {
      isFixed,
      name: "Rent",
      typicalAmount: 1800,
    };
    expect(
      firebaseToReconciliationExpense(
        "exp-1",
        reconciliationExpenseToFirebase(expense),
      ).isFixed,
    ).toBe(isFixed);
  });
});

describe("firebaseToReconciliationExpense", () => {
  it("sets id from parameter", () => {
    const result = firebaseToReconciliationExpense("exp-1", {
      name: "Water Bill",
      typicalAmount: 45,
    });
    expect(result.id).toBe("exp-1");
  });

  it("ignores a stored type field", () => {
    const result = firebaseToReconciliationExpense("exp-1", {
      name: "Gas",
      type: "running-balance",
      typicalAmount: 80,
    });
    expect(result).toEqual({ id: "exp-1", name: "Gas", typicalAmount: 80 });
  });

  it("round-trips through serialization", () => {
    const original = {
      name: "Phone",
      typicalAmount: 90,
    };
    const firebase = reconciliationExpenseToFirebase(original);
    const result = firebaseToReconciliationExpense("exp-1", firebase);
    expect(result).toEqual({ id: "exp-1", ...original });
  });
});
