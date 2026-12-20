import { describe, expect, it } from "vitest";

import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";
import { goalEarmarkedOn } from "@/lib/goal-ledger-holders";

// The bike was here from 01-10, left on 02-01, came back and left again on
// 02-01, and came back for good on 03-01.
const firstStay = makeGoal({
  id: "bike-1",
  movedGoalId: "bike",
  createdAt: "2026-01-10",
  deletedAt: "2026-02-01",
});
const sameDayStay = makeGoal({
  id: "bike-2",
  movedGoalId: "bike",
  createdAt: "2026-02-01",
  deletedAt: "2026-02-01",
  arrivalTransferId: "-move1",
});
const bike = makeGoal({
  id: "bike",
  createdAt: "2026-03-01",
  arrivalTransferId: "-move3",
});
const goals = [bike, sameDayStay, firstStay];

describe("goalEarmarkedOn", () => {
  it("funds the stay a deposit is dated within", () => {
    expect(goalEarmarkedOn(goals, "bike", "2026-01-20")).toBe("bike-1");
  });

  it("funds the earliest stay covering a day the goal left and came back", () => {
    expect(goalEarmarkedOn(goals, "bike", "2026-02-01")).toBe("bike-1");
  });

  it("funds the goal for a deposit dated while it was away", () => {
    expect(goalEarmarkedOn(goals, "bike", "2026-02-10")).toBe("bike");
  });

  it("funds the goal for a deposit from before it was ever here", () => {
    expect(goalEarmarkedOn(goals, "bike", "2026-01-05")).toBe("bike");
  });

  it("funds a record left behind that it names", () => {
    expect(goalEarmarkedOn(goals, "bike-1", "2026-01-20")).toBe("bike-1");
  });
});
