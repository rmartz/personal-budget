import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/savings-goals", () => ({
  changeLedgerGoals: vi.fn(),
  createSavingsGoal: vi.fn(),
}));

import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";
import { createBudget, updateBudget } from "@/services/budgets";
import { changeLedgerGoals, createSavingsGoal } from "@/services/savings-goals";

beforeEach(() => {
  // Today is 2026-03-10.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 2, 10, 12));
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

/** The budget as `updateBudget` would save it, from `stored`. */
async function savedAfterEdit(stored: BudgetLedgerSavingsGoal) {
  let saved: BudgetLedgerSavingsGoal[] | undefined;
  vi.mocked(changeLedgerGoals).mockImplementation((_uid, _ledger, change) => {
    saved = change([stored]);
    return Promise.resolve(true);
  });
  await updateBudget("uid", "ledger", stored.id, {
    monthlyAmount: 60,
    name: "Fuel",
    targetAmount: 300,
  });
  return saved?.[0];
}

const fuel = makeGoal({
  id: "fuel",
  monthlyAmount: 6,
  openingAmount: 6,
  refills: true,
});

describe("updateBudget", () => {
  it("asks to open with its new first month when changed the day it was created", async () => {
    const saved = await savedAfterEdit({ ...fuel, createdAt: "2026-03-10" });
    expect(saved?.openingAmount).toBe(60);
  });

  it("keeps its opening amount when changed on a later day", async () => {
    const saved = await savedAfterEdit({ ...fuel, createdAt: "2026-03-01" });
    expect(saved?.openingAmount).toBe(6);
  });

  it("gives no opening amount to a budget saved without one", async () => {
    const saved = await savedAfterEdit({
      ...fuel,
      createdAt: "2026-03-10",
      openingAmount: undefined,
    });
    expect(saved?.openingAmount).toBeUndefined();
  });

  it("saves its new monthly amount", async () => {
    const saved = await savedAfterEdit({ ...fuel, createdAt: "2026-03-01" });
    expect(saved?.monthlyAmount).toBe(60);
  });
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
