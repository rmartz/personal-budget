import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/transactions", () => ({
  createTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
  updateTransaction: vi.fn(),
}));

vi.mock("@/lib/firebase/client", () => ({
  getClientApp: vi.fn(() => ({ name: "mock-app" })),
}));

import { purchaseGoal } from "@/services/goal-purchase";
import { createTransaction } from "@/services/transactions";

afterEach(() => {
  vi.clearAllMocks();
});

describe("purchaseGoal", () => {
  it("refuses a budget, recording nothing", async () => {
    const budget = {
      id: "food",
      ledgerId: "ledger",
      name: "Eating Out",
      targetAmount: 300,
      priority: 1,
      kind: "multi" as const,
      refills: true as const,
      closedPeriods: [],
      purchases: [],
    };
    await expect(
      purchaseGoal("uid", budget, {
        amount: 20,
        date: "2026-03-20",
        description: "Lunch",
      }),
    ).rejects.toThrow("is a budget");
    expect(createTransaction).not.toHaveBeenCalled();
  });
});
