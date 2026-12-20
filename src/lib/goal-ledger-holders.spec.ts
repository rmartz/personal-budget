import { describe, expect, it } from "vitest";

import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";
import { goalEarmarkedBy } from "@/lib/goal-ledger-holders";

// Push keys sort in the order they were made: the bike was here, moved away,
// and came back with the move "-move2". Deposit ids compare with move ids.
const firstStay = makeGoal({
  id: "bike-old",
  movedGoalId: "bike",
  createdAt: "2026-01-10",
  closedAt: "2026-02-01",
  deletedAt: "2026-02-01",
});
const secondStay = makeGoal({
  id: "bike",
  createdAt: "2026-03-01",
  arrivalTransferId: "-move2",
});

describe("goalEarmarkedBy", () => {
  it("goes to the goal when recorded after it arrived", () => {
    expect(goalEarmarkedBy([secondStay, firstStay], "bike", "-move3")).toBe(
      "bike",
    );
  });

  it("goes to the earlier stay when recorded before the goal came back", () => {
    expect(goalEarmarkedBy([secondStay, firstStay], "bike", "-move1")).toBe(
      "bike-old",
    );
  });

  it("goes to the first stay when recorded before the goal ever arrived", () => {
    expect(goalEarmarkedBy([secondStay], "bike", "-move1")).toBe("bike");
  });

  it("goes to the latest stay when none records its move", () => {
    // Moves from before goals recorded the transfer they arrived with.
    const unclaimed = { ...secondStay, arrivalTransferId: undefined };
    expect(goalEarmarkedBy([unclaimed, firstStay], "bike", "-move1")).toBe(
      "bike",
    );
  });

  it("goes to no goal when the ledger never had it", () => {
    expect(goalEarmarkedBy([firstStay], "tent", "-move1")).toBeUndefined();
  });
});
