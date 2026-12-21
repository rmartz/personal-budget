import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/savings-goals", () => ({
  createSavingsGoal: vi.fn(),
  deleteSavingsGoalAndReorder: vi.fn(),
}));

vi.mock("firebase/database", () => ({
  get: vi.fn(),
  getDatabase: vi.fn(),
  ref: vi.fn(),
}));

vi.mock("@/lib/firebase/client", () => ({
  getClientApp: vi.fn(() => ({ name: "mock-app" })),
}));

import { get } from "firebase/database";

import { budgetLedgerTransactionToFirebase } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  makeDeposit,
  makeExpense,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import { createBudget, deleteLedgerRecord } from "@/services/budgets";
import {
  createSavingsGoal,
  deleteSavingsGoalAndReorder,
} from "@/services/savings-goals";

afterEach(() => {
  vi.clearAllMocks();
});

describe("createBudget", () => {
  it("stores a multi-purchase record that refills", async () => {
    await createBudget("uid", "ledger", {
      monthlyAmount: 60,
      name: "Eating Out",
      targetAmount: 300,
    });
    expect(createSavingsGoal).toHaveBeenCalledWith("uid", "ledger", {
      name: "Eating Out",
      targetAmount: 300,
      kind: "multi",
      monthlyAmount: 60,
      openingAmount: 60,
      purchases: [],
      refills: true,
    });
  });

  it("asks to open with its cap when the cap is below its monthly amount", async () => {
    await createBudget("uid", "ledger", {
      monthlyAmount: 80,
      name: "Fuel",
      targetAmount: 50,
    });
    expect(createSavingsGoal).toHaveBeenCalledWith(
      "uid",
      "ledger",
      expect.objectContaining({ openingAmount: 50 }),
    );
  });
});

describe("deleteLedgerRecord", () => {
  /** Deletes "fuel" from a ledger storing `stored`, and says how. */
  async function deleteFuelWith(stored: Record<string, unknown>) {
    vi.mocked(get).mockResolvedValue({ val: () => stored } as never);
    await deleteLedgerRecord("uid", "ledger", "fuel");
    return vi.mocked(deleteSavingsGoalAndReorder).mock.calls[0]?.[3];
  }

  const stored = (tx: ReturnType<typeof makeExpense>) =>
    budgetLedgerTransactionToFirebase(tx);

  it("removes a budget no transaction names outright", async () => {
    const options = await deleteFuelWith({
      a: stored(makeDeposit("2026-03-10", 100)),
    });
    expect(options).toEqual({ removeIfBudget: true });
  });

  it("keeps a budget spent from, hidden", async () => {
    const options = await deleteFuelWith({
      a: stored(makeExpense("2026-03-10", 20, { goalId: "fuel" })),
    });
    expect(options).toEqual({ removeIfBudget: false });
  });

  it("keeps it, hidden, when a transaction can't be read", async () => {
    const options = await deleteFuelWith({ a: { amount: "unreadable" } });
    expect(options).toEqual({ removeIfBudget: false });
  });
});
