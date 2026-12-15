import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(),
  ref: vi.fn(),
  get: vi.fn(),
  set: vi.fn(),
  update: vi.fn(),
  push: vi.fn(),
  remove: vi.fn(),
  runTransaction: vi.fn(),
}));

vi.mock("@/lib/firebase/client", () => ({
  getClientApp: vi.fn(() => ({ name: "mock-app" })),
}));

import { get, ref, update } from "firebase/database";

import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";

import { editSavingsGoal } from "../savings-goals";

function makeGoal(
  overrides: Partial<BudgetLedgerSavingsGoal> = {},
): BudgetLedgerSavingsGoal {
  return {
    id: "goal-2",
    ledgerId: "from",
    name: "Bike",
    targetAmount: 800,
    fundedAmount: 120,
    priority: 2,
    purchases: [],
    ...overrides,
  };
}

const storedGoals: Record<string, Record<string, unknown>> = {
  from: {
    "goal-1": { name: "Car", targetAmount: 5000, priority: 1 },
    "goal-2": {
      name: "Bike",
      targetAmount: 800,
      fundedAmount: 120,
      priority: 2,
    },
    "goal-3": { name: "Tent", targetAmount: 300, priority: 3 },
  },
  to: {
    "goal-9": { name: "Roof", targetAmount: 9000, priority: 1 },
  },
};

beforeEach(() => {
  vi.mocked(ref).mockImplementation(
    (_db, path) => ({ path: path ?? "" }) as never,
  );
  vi.mocked(get).mockImplementation((target) => {
    const ledgerId = (target as unknown as { path: string }).path
      .split("/")
      .pop();
    const value = ledgerId === undefined ? undefined : storedGoals[ledgerId];
    return Promise.resolve({
      exists: () => value !== undefined,
      val: () => value,
    } as never);
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("editSavingsGoal", () => {
  it("updates the name and target in place when the ledger is unchanged", async () => {
    await editSavingsGoal("uid-1", makeGoal(), {
      name: "E-bike",
      targetAmount: 1500,
      ledgerId: "from",
    });
    expect(update).toHaveBeenCalledWith(
      { path: "users/uid-1/budgetLedgerSavingsGoals/from/goal-2" },
      { name: "E-bike", targetAmount: 1500 },
    );
  });

  it("moves the goal last in the new ledger and closes up the old one", async () => {
    await editSavingsGoal("uid-1", makeGoal(), {
      name: "E-bike",
      targetAmount: 1500,
      ledgerId: "to",
    });
    expect(update).toHaveBeenCalledWith(
      { path: "users/uid-1" },
      {
        "budgetLedgerSavingsGoals/from/goal-2": null,
        "budgetLedgerSavingsGoals/to/goal-2": {
          name: "E-bike",
          targetAmount: 1500,
          fundedAmount: 120,
          priority: 2,
        },
        "budgetLedgerSavingsGoals/from/goal-1/priority": 1,
        "budgetLedgerSavingsGoals/from/goal-3/priority": 2,
      },
    );
  });

  it("refuses to move a goal that has purchases", async () => {
    vi.mocked(get).mockResolvedValue({
      exists: () => true,
      val: () => ({
        "goal-2": {
          name: "Bike",
          targetAmount: 800,
          priority: 1,
          purchases: { p1: { amount: 50, date: "2026-03-09" } },
        },
      }),
    } as never);
    await expect(
      editSavingsGoal("uid-1", makeGoal(), {
        name: "Bike",
        targetAmount: 800,
        ledgerId: "to",
      }),
    ).rejects.toThrow("has purchases");
    expect(update).not.toHaveBeenCalled();
  });
});
