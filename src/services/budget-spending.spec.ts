import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(),
  ref: vi.fn(),
  get: vi.fn(),
}));

vi.mock("@/lib/firebase/client", () => ({
  getClientApp: vi.fn(() => ({ name: "mock-app" })),
}));

import { get } from "firebase/database";

import { assertCanSpendFromBudget } from "@/services/budget-spending";

function stored(record: Record<string, unknown> | undefined) {
  vi.mocked(get).mockResolvedValue({
    exists: () => record !== undefined,
    val: () => record,
  } as never);
}

const budget = {
  name: "Eating Out",
  targetAmount: 300,
  priority: 1,
  kind: "multi",
  refills: true,
  createdAt: "2026-03-10",
};

beforeEach(() => {
  stored(budget);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("assertCanSpendFromBudget", () => {
  it("allows spending on or after the budget's first day", async () => {
    await expect(
      assertCanSpendFromBudget("uid", "ledger", "eating-out", "2026-03-10", {
        newlyAssigned: true,
      }),
    ).resolves.toBeUndefined();
  });

  it("refuses spending dated before the budget's first day", async () => {
    await expect(
      assertCanSpendFromBudget("uid", "ledger", "eating-out", "2026-03-09", {
        newlyAssigned: true,
      }),
    ).rejects.toThrow("before it was created");
  });

  it("refuses a goal that is no budget", async () => {
    stored({ ...budget, refills: undefined });
    await expect(
      assertCanSpendFromBudget("uid", "ledger", "eating-out", "2026-03-10", {
        newlyAssigned: true,
      }),
    ).rejects.toThrow("not open");
  });

  it("refuses new spending for a deleted budget", async () => {
    stored({ ...budget, closedAt: "2026-04-01", deletedAt: "2026-04-01" });
    await expect(
      assertCanSpendFromBudget("uid", "ledger", "eating-out", "2026-03-20", {
        newlyAssigned: true,
      }),
    ).rejects.toThrow("not open");
  });

  it("lets spending a deleted budget already had move its day", async () => {
    stored({ ...budget, closedAt: "2026-04-01", deletedAt: "2026-04-01" });
    await expect(
      assertCanSpendFromBudget("uid", "ledger", "eating-out", "2026-03-20", {
        newlyAssigned: false,
      }),
    ).resolves.toBeUndefined();
  });
});
