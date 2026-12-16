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

vi.mock("@/services/transactions", () => ({
  createTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
}));

import { push, ref, runTransaction } from "firebase/database";

import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { editSavingsGoal } from "@/services/goal-edit";
import { createTransaction, deleteTransaction } from "@/services/transactions";

function makeGoal(
  overrides: Partial<FundedSavingsGoal> = {},
): FundedSavingsGoal {
  return {
    id: "bike",
    ledgerId: "from",
    name: "Bike",
    targetAmount: 800,
    fundedAmount: 0,
    priority: 1,
    kind: "multi",
    purchases: [],
    closedPeriods: [],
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
  vi.mocked(push).mockReturnValue({ key: "bike-old" } as never);
  vi.mocked(createTransaction).mockImplementation((_uid, ledgerId) =>
    Promise.resolve({ id: `tx-${ledgerId}` } as never),
  );
  vi.mocked(deleteTransaction).mockResolvedValue(undefined);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("editSavingsGoal", () => {
  it("updates the name and target in place when the ledger is unchanged", async () => {
    const written = storeGoals({
      bike: { name: "Bike", targetAmount: 800, priority: 1, note: "kept" },
    });
    await editSavingsGoal("uid-1", makeGoal(), {
      name: "E-bike",
      targetAmount: 1500,
      ledgerId: "from",
    });
    expect(written()).toMatchObject({
      bike: { name: "E-bike", targetAmount: 1500, note: "kept" },
    });
  });

  it("writes nothing for a goal deleted or moved before an in-place edit", async () => {
    const written = storeGoals({
      roof: { name: "Roof", targetAmount: 9000, priority: 1 },
    });
    await expect(
      editSavingsGoal("uid-1", makeGoal(), {
        name: "E-bike",
        targetAmount: 1500,
        ledgerId: "from",
      }),
    ).rejects.toThrow("no longer exists");
    expect(written()).toBeUndefined();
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

  const fromAndTo = {
    from: { bike: { name: "Bike", targetAmount: 800, priority: 1 } },
    to: { roof: { name: "Roof", targetAmount: 9000, priority: 1 } },
  };
  const move = { name: "E-bike", targetAmount: 1500, ledgerId: "to" };

  it("leaves the goal's history in its old ledger as a deleted goal", async () => {
    const written = storeGoals(fromAndTo);
    await editSavingsGoal("uid-1", makeGoal(), move);
    expect(written()).toMatchObject({
      from: { "bike-old": { name: "Bike", deletedAt: expect.any(String) } },
    });
  });

  it("moves the goal's unspent funding out of its old ledger", async () => {
    storeGoals(fromAndTo);
    await editSavingsGoal("uid-1", makeGoal({ fundedAmount: 300 }), move);
    expect(createTransaction).toHaveBeenCalledWith(
      "uid-1",
      "from",
      expect.objectContaining({
        type: "expense",
        amount: 300,
        goalId: "bike-old",
      }),
    );
  });

  it("brings the goal's unspent funding in to its new ledger", async () => {
    storeGoals(fromAndTo);
    await editSavingsGoal("uid-1", makeGoal({ fundedAmount: 300 }), move);
    expect(createTransaction).toHaveBeenCalledWith(
      "uid-1",
      "to",
      expect.objectContaining({ type: "deposit", amount: 300, goalId: "bike" }),
    );
  });

  it("records no transfer for a goal with no unspent funding", async () => {
    storeGoals(fromAndTo);
    await editSavingsGoal("uid-1", makeGoal(), move);
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it("undoes the transfer when the move fails", async () => {
    storeGoals(null);
    await expect(
      editSavingsGoal("uid-1", makeGoal({ fundedAmount: 300 }), move),
    ).rejects.toThrow("no longer exists");
    expect(vi.mocked(deleteTransaction).mock.calls).toEqual([
      ["uid-1", "from", "tx-from"],
      ["uid-1", "to", "tx-to"],
    ]);
  });
});
