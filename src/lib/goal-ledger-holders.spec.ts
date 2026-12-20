import { describe, expect, it } from "vitest";

import {
  makeDeposit,
  makeEarmark,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import { goalEarmarkedOn } from "@/lib/goal-ledger-holders";

// The bike was here from 01-10 to 02-01, and came back on 03-01.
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
  arrivalTransferId: "t2",
});

function holderOn(date: string, goals = [secondStay, firstStay]) {
  return goalEarmarkedOn(goals, "bike", makeEarmark("bike", date, 100), []);
}

describe("goalEarmarkedOn", () => {
  it("goes to the goal, even one that arrived with a transfer", () => {
    expect(holderOn("2026-03-05")).toBe("bike");
  });

  it("goes to the record of an earlier stay for a day within it", () => {
    expect(holderOn("2026-01-15")).toBe("bike-old");
  });

  it("goes to the first stay for a day before the goal was created", () => {
    expect(holderOn("2026-01-05")).toBe("bike-old");
  });

  it("goes to the next stay for a day between two", () => {
    expect(holderOn("2026-02-10")).toBe("bike");
  });

  it("ignores the order the goals are stored in", () => {
    // Moves from before goals recorded the transfer they arrived with.
    const unclaimed = { ...secondStay, arrivalTransferId: undefined };
    expect(
      [
        [unclaimed, firstStay],
        [firstStay, unclaimed],
      ].map((goals) => holderOn("2026-02-10", goals)),
    ).toEqual(["bike", "bike"]);
  });

  it("goes to no goal once the last stay has ended", () => {
    expect(holderOn("2026-02-10", [firstStay])).toBeUndefined();
  });
});

describe("goalEarmarkedOn — a goal that moved away and back on one day", () => {
  const returned = { ...secondStay, createdAt: "2026-02-01" };
  const arrival = makeDeposit("2026-02-01", 100, {
    goalId: "bike",
    transferId: "t2",
    createdAt: new Date("2026-02-01T12:00:00.000Z"),
  });

  function holderRecordedAt(createdAt: string) {
    const deposit = makeEarmark("bike", "2026-02-01", 100, {
      createdAt: new Date(createdAt),
    });
    return goalEarmarkedOn([returned, firstStay], "bike", deposit, [
      arrival,
      deposit,
    ]);
  }

  it("goes to the earlier stay when recorded before it came back", () => {
    expect(holderRecordedAt("2026-02-01T09:00:00.000Z")).toBe("bike-old");
  });

  it("goes to the later stay when recorded after it came back", () => {
    expect(holderRecordedAt("2026-02-01T15:00:00.000Z")).toBe("bike");
  });
});
