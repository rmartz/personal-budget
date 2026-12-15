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

import { ref, runTransaction, update } from "firebase/database";

import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";

import { editSavingsGoal } from "../savings-goals";

function makeGoal(
  overrides: Partial<BudgetLedgerSavingsGoal> = {},
): BudgetLedgerSavingsGoal {
  return {
    id: "bike",
    ledgerId: "from",
    name: "Bike",
    targetAmount: 800,
    fundedAmount: 120,
    priority: 1,
    kind: "multi",
    purchases: [],
    ...overrides,
  };
}

/** Runs the transaction's update on `stored` and returns what it wrote. */
function storeGoals(stored: unknown) {
  let written: unknown;
  vi.mocked(runTransaction).mockImplementation((_ref, apply) => {
    written = apply(stored);
    return Promise.resolve({
      committed: written !== undefined,
      snapshot: { exists: () => written !== undefined && written !== null },
    } as never);
  });
  return () => written;
}

beforeEach(() => {
  vi.mocked(ref).mockImplementation(
    (_db, path) => ({ path: path ?? "" }) as never,
  );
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
      { path: "users/uid-1/budgetLedgerSavingsGoals/from/bike" },
      { name: "E-bike", targetAmount: 1500 },
    );
  });

  it("moves the goal to the other ledger in one transaction", async () => {
    const written = storeGoals({
      from: { bike: { name: "Bike", targetAmount: 800, priority: 1 } },
      to: { roof: { name: "Roof", targetAmount: 9000, priority: 1 } },
    });
    await editSavingsGoal("uid-1", makeGoal(), {
      name: "E-bike",
      targetAmount: 1500,
      ledgerId: "to",
    });
    expect(written()).toMatchObject({
      from: {},
      to: { bike: { name: "E-bike", targetAmount: 1500, priority: 2 } },
    });
  });

  it("refuses to move a goal whose stored record has purchases", async () => {
    storeGoals({
      from: {
        bike: {
          name: "Bike",
          targetAmount: 800,
          priority: 1,
          purchases: { p1: { amount: 50, date: "2026-03-09" } },
        },
      },
    });
    await expect(
      editSavingsGoal("uid-1", makeGoal(), {
        name: "Bike",
        targetAmount: 800,
        ledgerId: "to",
      }),
    ).rejects.toThrow("has purchases");
  });

  it("reports a goal that is gone when nothing is stored", async () => {
    storeGoals(null);
    await expect(
      editSavingsGoal("uid-1", makeGoal(), {
        name: "Bike",
        targetAmount: 800,
        ledgerId: "to",
      }),
    ).rejects.toThrow("no longer exists");
  });
});
