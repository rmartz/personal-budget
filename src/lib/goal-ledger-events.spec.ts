import { describe, expect, it } from "vitest";

import { ledgerEventDays, withSpendingNetted } from "@/lib/goal-ledger-events";
import {
  makeDeposit,
  makeEarmark,
  makeExpense,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const trip = makeGoal({ id: "trip" });

describe("ledgerEventDays", () => {
  it("leaves a goal's purchases out of the day's net", () => {
    const [day] = ledgerEventDays(
      [trip],
      [
        makeDeposit("2026-01-05", 300),
        makeGoalPurchase("trip", "2026-01-05", 100),
      ],
    );
    expect(day?.netCents).toBe(30_000);
  });

  it("keeps a purchase for a goal not in the ledger in the day's net", () => {
    const [day] = ledgerEventDays(
      [trip],
      [
        makeDeposit("2026-01-05", 300),
        makeGoalPurchase("gone", "2026-01-05", 100),
      ],
    );
    expect(day?.netCents).toBe(20_000);
  });

  it("records a goal's transfer in apart from the day's net", () => {
    const [day] = ledgerEventDays(
      [trip],
      [makeDeposit("2026-01-05", 300, { goalId: "trip", transferId: "t1" })],
    );
    expect(day?.transfersIn).toEqual([
      { goalId: "trip", cents: 30_000, part: 0 },
    ]);
  });

  it("keeps a transfer in for a goal not in the ledger in the day's net", () => {
    const [day] = ledgerEventDays(
      [trip],
      [makeDeposit("2026-01-05", 300, { goalId: "gone", transferId: "t1" })],
    );
    expect(day?.netCents).toBe(30_000);
  });

  it("records an earmark apart from the day's net", () => {
    const [day] = ledgerEventDays(
      [trip],
      [makeDeposit("2026-01-05", 300), makeEarmark("trip", "2026-01-05", 100)],
    );
    expect(day).toMatchObject({
      netCents: 30_000,
      earmarks: [{ goalId: "trip", cents: 10_000 }],
    });
  });

  it("keeps a one-off deposit in the day's net and counts it apart", () => {
    const [day] = ledgerEventDays(
      [trip],
      [
        makeDeposit("2026-01-05", 300),
        makeDeposit("2026-01-05", 100, { kind: "oneOff" }),
      ],
    );
    expect(day).toMatchObject({ netCents: 40_000, oneOffCents: 10_000 });
  });

  it("counts a negative one-off amount as ordinary spending", () => {
    const [day] = ledgerEventDays(
      [trip],
      [
        makeDeposit("2026-01-05", 200),
        makeDeposit("2026-01-05", -150, { kind: "oneOff" }),
      ],
    );
    expect(day).toMatchObject({ netCents: 5_000, oneOffCents: 0 });
  });

  it("splits the day's net at a goal created during it", () => {
    const at = (time: string) => new Date(`2026-01-05T${time}:00.000Z`);
    const [day] = ledgerEventDays(
      [
        makeGoal({
          id: "deck",
          createdAt: "2026-01-05",
          createdAtTime: at("10:00").toISOString(),
        }),
      ],
      [
        makeDeposit("2026-01-05", 300, { createdAt: at("09:00") }),
        makeExpense("2026-01-05", 50, { createdAt: at("09:30") }),
        makeDeposit("2026-01-05", 100, { createdAt: at("11:00") }),
      ],
    );
    expect(day?.netParts).toEqual([25_000, 10_000]);
  });

  it("gives an earmark from a stay the goal left to that stay", () => {
    const left = makeGoal({
      id: "trip-old",
      movedGoalId: "trip",
      createdAt: "2026-01-01",
      deletedAt: "2026-02-01",
    });
    const [day] = ledgerEventDays(
      [left, { ...trip, createdAt: "2026-03-01" }],
      [makeEarmark("trip", "2026-01-05", 100)],
    );
    expect(day?.earmarks).toEqual([
      { goalId: "trip-old", cents: 10_000, part: 0 },
    ]);
  });

  it("adds a day for a closing with no transactions", () => {
    const days = ledgerEventDays([{ ...trip, closedAt: "2026-02-01" }], []);
    expect(days).toEqual([
      expect.objectContaining({ date: "2026-02-01", closingGoalIds: ["trip"] }),
    ]);
  });

  it("skips a closing reopened on the same day", () => {
    const days = ledgerEventDays(
      [
        {
          ...trip,
          closedPeriods: [{ closedAt: "2026-02-01", reopenedAt: "2026-02-01" }],
        },
      ],
      [],
    );
    expect(days).toEqual([]);
  });

  it("adds a day for a settings change", () => {
    const days = ledgerEventDays(
      [
        {
          ...trip,
          priorSettings: { "2026-03-01": { priority: 2, targetAmount: 500 } },
        },
      ],
      [],
    );
    expect(days.map((day) => day.date)).toEqual(["2026-03-01"]);
  });

  it("orders the days by date", () => {
    const days = ledgerEventDays(
      [{ ...trip, closedAt: "2026-02-01" }],
      [makeExpense("2026-03-01", 10), makeDeposit("2026-01-05", 300)],
    );
    expect(days.map((day) => day.date)).toEqual([
      "2026-01-05",
      "2026-02-01",
      "2026-03-01",
    ]);
  });
});

describe("ledgerEventDays — a moved goal's transfers in", () => {
  const day = "2026-05-04";
  // The record left by a first move claims no transfer; a later one does.
  const firstStay = makeGoal({
    id: "bike-old-1",
    movedGoalId: "bike",
    deletedAt: day,
  });
  const laterStay = makeGoal({
    id: "bike-old-3",
    movedGoalId: "bike",
    createdAt: day,
    deletedAt: day,
    arrivalTransferId: "t2",
  });

  function holderOf(
    goals: Parameters<typeof ledgerEventDays>[0],
    transferId: string,
  ) {
    const [event] = ledgerEventDays(goals, [
      makeDeposit(day, 300, { goalId: "bike", transferId }),
    ]);
    return event?.transfersIn[0]?.goalId;
  }

  it("goes to the record that claims it, before one that claims none", () => {
    expect(holderOf([firstStay, laterStay], "t2")).toBe("bike-old-3");
  });

  it("skips a goal that arrived with another transfer", () => {
    const bike = makeGoal({
      id: "bike",
      createdAt: day,
      arrivalTransferId: "t3",
    });
    expect(holderOf([bike], "t1")).toBeUndefined();
  });

  it("goes to a goal that claims none when no record claims it", () => {
    const bike = makeGoal({ id: "bike", createdAt: day });
    expect(holderOf([bike, laterStay], "t1")).toBe("bike");
  });

  it("lists a goal on the day it was deleted", () => {
    const days = ledgerEventDays(
      [{ ...trip, closedAt: "2026-02-01", deletedAt: "2026-03-01" }],
      [makeDeposit("2026-01-05", 300)],
    );
    expect(
      days.find((day) => day.date === "2026-03-01")?.deletedGoalIds,
    ).toEqual(["trip"]);
  });
});

describe("withSpendingNetted", () => {
  it("takes later spending out of the day's earlier money", () => {
    expect(withSpendingNetted([100_000, -100_000])).toEqual([0, 0]);
  });

  it("takes earlier spending out of the day's later money", () => {
    expect(withSpendingNetted([-3_000, 10_000])).toEqual([0, 7_000]);
  });

  it("leaves a day that nets below zero negative in its first part", () => {
    expect(withSpendingNetted([2_000, -5_000])).toEqual([-3_000, 0]);
  });

  it("carries spending back past an empty part", () => {
    expect(withSpendingNetted([5_000, 0, -2_000])).toEqual([3_000, 0, 0]);
  });
});

describe("ledgerEventDays — a goal moving away", () => {
  const day = "2026-05-04";
  const left = makeGoal({
    id: "bike-old",
    movedGoalId: "bike",
    closedAt: day,
    deletedAt: day,
  });
  const transferOut = {
    ...makeGoalPurchase("bike-old", day, 300),
    transferId: "bike-old",
  };

  it("records its transfer out apart from its purchases", () => {
    const [event] = ledgerEventDays([left], [transferOut]);
    expect(event).toMatchObject({
      netCents: 0,
      purchases: [],
      transfersOut: [{ goalId: "bike-old", cents: 30_000 }],
    });
  });

  it("lists the record it leaves behind as leaving that day", () => {
    const [event] = ledgerEventDays([left], [transferOut]);
    expect(event?.leavingGoalIds).toEqual(["bike-old"]);
  });

  it("doesn't list a record with no transfer out", () => {
    const [event] = ledgerEventDays([left], []);
    expect(event?.leavingGoalIds).toEqual([]);
  });
});
