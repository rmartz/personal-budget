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

import { getDatabase, ref, runTransaction } from "firebase/database";

import type { FirebaseBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";

import { syncGoalPurchaseWithTransaction } from "../goal-purchase";

type Goals = Record<string, FirebaseBudgetLedgerSavingsGoal>;
type GoalsUpdater = (current: Goals | null) => Goals | null | undefined;

const goals: Goals = {
  trip: {
    name: "Trip",
    targetAmount: 3000,
    fundedAmount: 1200,
    priority: 1,
    purchases: {
      airfare: { amount: 640, date: "2026-03-09", transactionId: "txn-air" },
      hotel: { amount: 300, date: "2026-03-10", transactionId: "txn-hotel" },
    },
  },
  laptop: {
    name: "Laptop",
    targetAmount: 1500,
    fundedAmount: 400,
    priority: 2,
  },
};

async function runSync(
  change: { amount: number; date: Date } | undefined,
  transactionId = "txn-air",
): Promise<Goals | null | undefined> {
  await syncGoalPurchaseWithTransaction(
    "uid-1",
    "ledger-1",
    transactionId,
    change,
  );
  const updater = vi.mocked(runTransaction).mock.calls[0]?.[1] as
    GoalsUpdater | undefined;
  if (updater === undefined) throw new Error("runTransaction not called");
  return updater(goals);
}

beforeEach(() => {
  vi.mocked(getDatabase).mockReturnValue({ type: "mock-db" } as never);
  vi.mocked(ref).mockReturnValue({ type: "mock-ref" } as never);
  vi.mocked(runTransaction).mockResolvedValue({ committed: true } as never);
});

afterEach(() => {
  vi.resetAllMocks();
});

describe("syncGoalPurchaseWithTransaction", () => {
  it("updates the linked purchase's amount and date", async () => {
    const result = await runSync({ amount: 710, date: new Date(2026, 3, 1) });

    expect(result?.["trip"]?.purchases?.["airfare"]).toEqual({
      amount: 710,
      date: "2026-04-01",
      transactionId: "txn-air",
    });
  });

  it("leaves the goal's other purchases alone", async () => {
    const result = await runSync({ amount: 710, date: new Date(2026, 3, 1) });

    expect(result?.["trip"]?.purchases?.["hotel"]).toEqual(
      goals["trip"]?.purchases?.["hotel"],
    );
  });

  it("removes the linked purchase when its expense is deleted", async () => {
    const result = await runSync(undefined);

    expect(Object.keys(result?.["trip"]?.purchases ?? {})).toEqual(["hotel"]);
  });

  it("drops the purchases key once the last purchase is removed", async () => {
    await syncGoalPurchaseWithTransaction(
      "uid-1",
      "ledger-1",
      "txn-only",
      undefined,
    );
    const updater = vi.mocked(runTransaction).mock
      .calls[0]?.[1] as GoalsUpdater;
    const result = updater({
      solo: {
        name: "Solo",
        targetAmount: 100,
        fundedAmount: 0,
        priority: 1,
        purchases: {
          only: { amount: 50, date: "2026-03-09", transactionId: "txn-only" },
        },
      },
    });

    expect(result?.["solo"]).toEqual({
      name: "Solo",
      targetAmount: 100,
      fundedAmount: 0,
      priority: 1,
    });
  });

  it("keeps other goals as they are", async () => {
    const result = await runSync(undefined);

    expect(result?.["laptop"]).toEqual(goals["laptop"]);
  });

  it("writes back a null ledger so Firebase retries with the stored goals", async () => {
    await syncGoalPurchaseWithTransaction(
      "uid-1",
      "ledger-1",
      "txn-air",
      undefined,
    );
    const updater = vi.mocked(runTransaction).mock
      .calls[0]?.[1] as GoalsUpdater;

    expect(updater(null)).toBeNull();
  });
});
