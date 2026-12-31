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
  it("stores a record that refills", async () => {
    await createBudget("uid", "ledger", {
      monthlyAmount: 60,
      name: "Eating Out",
      targetAmount: 300,
    });
    expect(createSavingsGoal).toHaveBeenCalledWith("uid", "ledger", {
      name: "Eating Out",
      targetAmount: 300,
      monthlyAmount: 60,
      openingAmount: 60,
      purchases: [],
      refills: true,
    });
  });

  it("opens with its whole monthly amount below a smaller carryover cap", async () => {
    // The cap limits only what carries over (#1156).
    await createBudget("uid", "ledger", {
      monthlyAmount: 80,
      name: "Fuel",
      targetAmount: 50,
    });
    expect(createSavingsGoal).toHaveBeenCalledWith(
      "uid",
      "ledger",
      expect.objectContaining({ openingAmount: 80, targetAmount: 50 }),
    );
  });

  it("opens a weekly one with the rest of the month's weeks and its buffer (#1307)", async () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 4, 12) });
    const cadence = { anchorOn: "2027-01-04", every: 1, unit: "week" } as const;
    await createBudget("uid", "ledger", {
      cadence,
      name: "Groceries",
      periodAmount: 100,
    });
    vi.useRealTimers();
    expect(createSavingsGoal).toHaveBeenCalledWith("uid", "ledger", {
      cadence,
      name: "Groceries",
      openingAmount: 482.16,
      periodAmount: 100,
      purchases: [],
      refills: true,
    });
  });
});
