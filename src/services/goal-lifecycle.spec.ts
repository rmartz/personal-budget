import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(),
  push: vi.fn(),
  ref: vi.fn(),
  remove: vi.fn(),
  runTransaction: vi.fn(),
  set: vi.fn(),
}));

vi.mock("@/lib/firebase/client", () => ({
  getClientApp: vi.fn(() => ({ name: "mock-app" })),
}));

import { getDatabase, ref, runTransaction, set } from "firebase/database";

import { todayCalendarDay } from "@/lib/calendar-day";
import type {
  BudgetLedgerSavingsGoal,
  FirebaseBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";
import { closeGoal, reopenGoal } from "@/services/goal-lifecycle";

type StoredGoals = Record<string, FirebaseBudgetLedgerSavingsGoal>;
type GoalsUpdater = (
  current: StoredGoals | null,
) => StoredGoals | null | undefined;

const goal: BudgetLedgerSavingsGoal = {
  id: "goal-1",
  ledgerId: "ledger-1",
  name: "Vacation",
  targetAmount: 3000,
  priority: 1,
  purchases: [{ id: "p", amount: 400, date: "2026-03-09" }],
  closedPeriods: [],
};

function stored(
  overrides: Partial<FirebaseBudgetLedgerSavingsGoal> = {},
): StoredGoals {
  return {
    "goal-1": {
      name: "Vacation",
      targetAmount: 3000,
      priority: 1,
      kind: "multi",
      purchases: { p: { amount: 400, date: "2026-03-09" } },
      ...overrides,
    },
  };
}

function capturedUpdater(): GoalsUpdater {
  const call = vi.mocked(runTransaction).mock.calls[0];
  if (call === undefined) throw new Error("runTransaction was not called");
  return call[1] as GoalsUpdater;
}

beforeEach(() => {
  vi.mocked(getDatabase).mockReturnValue({ type: "mock-db" } as never);
  vi.mocked(ref).mockImplementation(
    (_db, path) => ({ path: path ?? "" }) as never,
  );
});

afterEach(() => {
  vi.resetAllMocks();
});

function resolves(committed: boolean) {
  vi.mocked(runTransaction).mockResolvedValue({
    committed,
    snapshot: { exists: () => true },
  } as never);
}

describe("closeGoal", () => {
  it("records no expense", async () => {
    resolves(true);
    await closeGoal("uid-1", goal);
    expect(set).not.toHaveBeenCalled();
  });

  it("closes the goal today", async () => {
    resolves(true);
    await closeGoal("uid-1", goal);
    expect(capturedUpdater()(stored())?.["goal-1"]?.closedAt).toBe(
      todayCalendarDay(),
    );
  });

  it("drops a funded amount stored before funding was derived", async () => {
    resolves(true);
    await closeGoal("uid-1", goal);
    const legacy = { ...stored()["goal-1"], fundedAmount: 900 };
    expect(
      capturedUpdater()({ "goal-1": legacy } as StoredGoals)?.["goal-1"],
    ).not.toHaveProperty("fundedAmount");
  });
});

describe("closeGoal refused", () => {
  it("fails when the goal is no longer open", async () => {
    resolves(false);
    await expect(closeGoal("uid-1", goal)).rejects.toThrow(
      "Savings goal goal-1 is no longer open",
    );
  });
});

describe("reopenGoal", () => {
  const closedByPurchase = {
    ...stored()["goal-1"],
    closedAt: "2026-03-09",
    closedByPurchase: "p",
    purchases: {
      p: { amount: 400, date: "2026-03-09", transactionId: "tx-1" },
    },
  };

  async function reopened() {
    resolves(true);
    await reopenGoal("uid-1", { ...goal, closedAt: "2026-03-09" });
    return capturedUpdater()({ "goal-1": closedByPurchase } as StoredGoals)?.[
      "goal-1"
    ];
  }

  it("opens the goal", async () => {
    expect((await reopened())?.closedAt).toBeUndefined();
  });

  it("keeps the purchase it closed on", async () => {
    expect(Object.keys((await reopened())?.purchases ?? {})).toEqual(["p"]);
  });

  it("forgets the purchase it closed on", async () => {
    expect(await reopened()).not.toHaveProperty("closedByPurchase");
  });

  it("writes only the ledger's goals, never its expenses", async () => {
    await reopened();
    expect(vi.mocked(runTransaction).mock.calls[0]?.[0]).toEqual({
      path: "users/uid-1/budgetLedgerSavingsGoals/ledger-1",
    });
  });

  it("fails when the goal is no longer closed", async () => {
    resolves(false);
    await expect(reopenGoal("uid-1", goal)).rejects.toThrow(
      "Savings goal goal-1 can't be reopened",
    );
  });
});
