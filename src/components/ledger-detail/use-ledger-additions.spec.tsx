import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useLedgerAdditions } from "@/components/ledger-detail/use-ledger-additions";

const services = vi.hoisted(() => ({
  createBudget: vi.fn(),
  createNewGoal: vi.fn(),
}));
vi.mock("@/services/budgets", () => ({ createBudget: services.createBudget }));
vi.mock("@/services/savings-goals", () => ({
  createNewGoal: services.createNewGoal,
}));

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(cleanup);

function renderAdditions() {
  const selectTab = vi.fn();
  const { result } = renderHook(() =>
    useLedgerAdditions("uid-1", "home", selectTab),
  );
  return {
    add: {
      budget: () =>
        result.current.addBudget({ monthlyAmount: 60, name: "Food" }),
      goal: () => result.current.addGoal("Trip", 500),
    },
    selectTab,
  };
}

describe.each([
  ["budget", services.createBudget, "budgets"],
  ["goal", services.createNewGoal, "goals"],
] as const)("useLedgerAdditions — a %s (#1346)", (kind, create, tab) => {
  it("opens its tab once it is saved", async () => {
    create.mockResolvedValue(undefined);
    const { add, selectTab } = renderAdditions();
    await add[kind]();
    expect(selectTab).toHaveBeenCalledExactlyOnceWith(tab);
  });

  it("leaves the tab alone when the save fails", async () => {
    create.mockRejectedValue(new Error("offline"));
    const { add, selectTab } = renderAdditions();
    await expect(add[kind]()).rejects.toThrow("offline");
    expect(selectTab).not.toHaveBeenCalled();
  });
});
