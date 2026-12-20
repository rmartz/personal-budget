import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(),
  ref: vi.fn(),
  get: vi.fn(),
  set: vi.fn(),
  push: vi.fn(() => ({ key: "new-tx" })),
  remove: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/firebase/client", () => ({
  getClientApp: vi.fn(() => ({ name: "mock-app" })),
}));

vi.mock("@/services/budget-spending", () => ({
  assertCanSpendFromBudget: vi.fn(),
  getStoredBudget: vi.fn(),
}));

import { get, set, update } from "firebase/database";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  assertCanSpendFromBudget,
  getStoredBudget,
} from "@/services/budget-spending";
import { createExpense, updateTransaction } from "@/services/transactions";

const storedExpense = {
  type: BudgetLedgerTransactionType.Expense,
  date: "2026-03-20",
  amount: 10,
  description: "Lunch",
  createdAt: "2026-03-20T12:00:00.000Z",
  order: "V",
};

function storedTransactions(records: Record<string, unknown>) {
  vi.mocked(get).mockResolvedValue({
    exists: () => true,
    val: () => records,
  } as never);
}

const edit = { date: "2026-03-20", amount: 10, description: "Lunch" };

beforeEach(() => {
  storedTransactions({ tx: storedExpense });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("createExpense", () => {
  it("names the budget it was spent from", async () => {
    await createExpense("uid", "ledger", { ...edit, budgetId: "food" });
    expect(vi.mocked(set).mock.calls[0]?.[1]).toMatchObject({
      type: BudgetLedgerTransactionType.Expense,
      goalId: "food",
    });
  });

  it("saves nothing when the budget can't take it", async () => {
    vi.mocked(assertCanSpendFromBudget).mockRejectedValueOnce(
      new Error("too early"),
    );
    await expect(
      createExpense("uid", "ledger", { ...edit, budgetId: "food" }),
    ).rejects.toThrow("too early");
    expect(set).not.toHaveBeenCalled();
  });
});

describe("updateTransaction with a budget", () => {
  it("assigns a plain expense to a budget", async () => {
    await updateTransaction("uid", "ledger", "tx", {
      ...edit,
      budgetId: "food",
    });
    expect(vi.mocked(update).mock.calls[0]?.[1]).toMatchObject({
      goalId: "food",
    });
  });

  it("takes an expense off its budget", async () => {
    storedTransactions({ tx: { ...storedExpense, goalId: "food" } });
    vi.mocked(getStoredBudget).mockResolvedValue({ id: "food" } as never);
    await updateTransaction("uid", "ledger", "tx", { ...edit, budgetId: null });
    expect(vi.mocked(update).mock.calls[0]?.[1]).toMatchObject({
      goalId: null,
    });
  });

  it("refuses to give a goal's purchase a budget", async () => {
    storedTransactions({ tx: { ...storedExpense, goalId: "trip" } });
    vi.mocked(getStoredBudget).mockResolvedValue(undefined);
    await expect(
      updateTransaction("uid", "ledger", "tx", { ...edit, budgetId: "food" }),
    ).rejects.toThrow("can't be spent from a budget");
    expect(update).not.toHaveBeenCalled();
  });

  it("checks a budget's spending moved to another day", async () => {
    storedTransactions({ tx: { ...storedExpense, goalId: "food" } });
    vi.mocked(getStoredBudget).mockResolvedValue({ id: "food" } as never);
    await updateTransaction("uid", "ledger", "tx", {
      ...edit,
      date: "2026-03-01",
    });
    expect(assertCanSpendFromBudget).toHaveBeenCalledWith(
      "uid",
      "ledger",
      "food",
      "2026-03-01",
      { newlyAssigned: false },
    );
  });
});

describe("updateTransaction leaving the budget and day alone", () => {
  it("doesn't read the goal a purchase names", async () => {
    storedTransactions({ tx: { ...storedExpense, goalId: "trip" } });
    await updateTransaction("uid", "ledger", "tx", edit);
    expect(getStoredBudget).not.toHaveBeenCalled();
  });
});
