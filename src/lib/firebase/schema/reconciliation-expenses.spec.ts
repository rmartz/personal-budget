import { describe, expect, it } from "vitest";

import {
  expenseTypeFor,
  firebaseToReconciliationExpense,
  reconciliationExpenseToFirebase,
  ReconciliationExpenseType,
} from "@/lib/firebase/schema/reconciliation-expenses";

describe("reconciliationExpenseToFirebase", () => {
  it("serializes all fields", () => {
    const result = reconciliationExpenseToFirebase({
      name: "Electric Bill",
      type: ReconciliationExpenseType.StatementBalance,
      typicalAmount: 120,
    });
    expect(result).toEqual({
      name: "Electric Bill",
      type: "statement-balance",
      typicalAmount: 120,
    });
  });

  it.each([
    [ReconciliationExpenseType.NotSetAside, "not-set-aside"],
    [ReconciliationExpenseType.RunningBalance, "running-balance"],
    [ReconciliationExpenseType.StatementBalance, "statement-balance"],
  ])("stores the %s type as %s", (type, stored) => {
    expect(
      reconciliationExpenseToFirebase({
        name: "Internet",
        type,
        typicalAmount: 60,
      }).type,
    ).toBe(stored);
  });
});

describe("expenseTypeFor", () => {
  it.each([
    [undefined, ReconciliationExpenseType.StatementBalance],
    ["rewards", ReconciliationExpenseType.NotSetAside],
  ])("for card %s is %s", (cardId, type) => {
    expect(expenseTypeFor(cardId)).toBe(type);
  });
});

describe("an expense charged to a card", () => {
  it("reads as not set aside whatever type is stored", () => {
    expect(
      firebaseToReconciliationExpense("exp-1", {
        cardId: "rewards",
        name: "Streaming",
        type: "statement-balance",
        typicalAmount: 15,
      }).type,
    ).toBe(ReconciliationExpenseType.NotSetAside);
  });

  it("round-trips its card", () => {
    const expense = {
      cardId: "rewards",
      name: "Streaming",
      type: ReconciliationExpenseType.NotSetAside,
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

describe("an expense's fixed setting", () => {
  it.each([true, false])("round-trips %s", (isFixed) => {
    const expense = {
      isFixed,
      name: "Rent",
      type: ReconciliationExpenseType.StatementBalance,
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
      type: ReconciliationExpenseType.StatementBalance,
      typicalAmount: 45,
    });
    expect(result.id).toBe("exp-1");
  });

  // Older saves, from before cards existed, can hold any of these.
  it.each(["not-set-aside", "running-balance", "statement-balance"])(
    "reads a stored %s type with no card as paid from cash",
    (stored) => {
      const result = firebaseToReconciliationExpense("exp-1", {
        name: "Gas",
        type: stored,
        typicalAmount: 80,
      });
      expect(result.type).toBe(ReconciliationExpenseType.StatementBalance);
    },
  );

  it("keeps every other field of an older running-balance save", () => {
    const result = firebaseToReconciliationExpense("exp-1", {
      isFixed: false,
      name: "Gas",
      type: "running-balance",
      typicalAmount: 80,
    });
    expect(result).toEqual({
      id: "exp-1",
      isFixed: false,
      name: "Gas",
      type: ReconciliationExpenseType.StatementBalance,
      typicalAmount: 80,
    });
  });

  it("rejects a stored type it doesn't know", () => {
    expect(() =>
      firebaseToReconciliationExpense("exp-1", {
        name: "Gas",
        type: "monthly",
        typicalAmount: 80,
      }),
    ).toThrow();
  });

  it("rejects a record with no type", () => {
    expect(() =>
      firebaseToReconciliationExpense("exp-1", {
        name: "Gas",
        typicalAmount: 80,
      }),
    ).toThrow();
  });

  it("round-trips through serialization", () => {
    const original = {
      name: "Phone",
      type: ReconciliationExpenseType.StatementBalance,
      typicalAmount: 90,
    };
    const firebase = reconciliationExpenseToFirebase(original);
    const result = firebaseToReconciliationExpense("exp-1", firebase);
    expect(result.name).toBe(original.name);
    expect(result.type).toBe(original.type);
    expect(result.typicalAmount).toBe(original.typicalAmount);
  });
});
