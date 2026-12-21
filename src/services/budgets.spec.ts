import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/savings-goals", () => ({
  createSavingsGoal: vi.fn(),
}));

import { createBudget } from "@/services/budgets";
import { createSavingsGoal } from "@/services/savings-goals";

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

  it("refuses a cap below its monthly amount", async () => {
    await expect(
      createBudget("uid", "ledger", {
        monthlyAmount: 80,
        name: "Fuel",
        targetAmount: 50,
      }),
    ).rejects.toThrow();
  });
});
