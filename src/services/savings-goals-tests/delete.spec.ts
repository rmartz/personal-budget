import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/client", () => ({
  getClientApp: vi.fn(() => ({ name: "mock-app" })),
}));

import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";
import { withGoalDeleted } from "@/services/savings-goals";

const TODAY = "2026-03-12";
const fuel = makeGoal({ id: "fuel", priority: 1, refills: true });
const roof = makeGoal({ id: "roof", priority: 2 });

describe("withGoalDeleted", () => {
  it("keeps a deleted budget, hidden, by default", () => {
    const deleted = withGoalDeleted([fuel, roof], "fuel", TODAY).find(
      (goal) => goal.id === "fuel",
    );
    expect(deleted?.deletedAt).toBe(TODAY);
  });

  it("removes a budget outright when asked (#1068)", () => {
    const ids = withGoalDeleted([fuel, roof], "fuel", TODAY, {
      removeIfBudget: true,
    }).map((goal) => goal.id);
    expect(ids).toEqual(["roof"]);
  });

  it("never removes a goal outright", () => {
    const deleted = withGoalDeleted([fuel, roof], "roof", TODAY, {
      removeIfBudget: true,
    }).find((goal) => goal.id === "roof");
    expect(deleted?.deletedAt).toBe(TODAY);
  });

  it("closes up the priorities of the goals left open", () => {
    const left = withGoalDeleted([fuel, roof], "fuel", TODAY, {
      removeIfBudget: true,
    });
    expect(left.map((goal) => goal.priority)).toEqual([1]);
  });
});
