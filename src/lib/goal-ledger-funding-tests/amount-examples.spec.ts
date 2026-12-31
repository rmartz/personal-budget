/**
 * The examples in docs/schedule.md, "The rules a Budget's money follows"
 * (#1376). Change one there when its figures change here.
 */
import { describe, expect, it } from "vitest";

import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import {
  type Amount,
  CREATED,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";

const MONDAYS = weeksCadence(1, CREATED, CREATED);

/** Weekly from Monday, January 4, opening with the $482.16 of $100 a week. */
const weekly = (amount: number, cap?: number): Amount => ({
  amount,
  cadence: MONDAYS,
  cap,
});

describe("computeLedgerGoalFunding — the documented examples (#1376)", () => {
  it("adds what a deposit pays of a raise at once", () => {
    const raised: Scenario = {
      changes: [["2027-01-05", weekly(140)]],
      deposits: [["2027-01-06", 25]],
      first: weekly(100),
    };
    expect(figuresOn("2027-01-05", raised).left).toBe(100);
    expect(figuresOn("2027-01-06", raised).left).toBe(125);
  });

  it.each([
    ["every week so far without a cap", undefined, 300, 420],
    ["only this week when its $50 cap is full", 50, 150, 190],
  ])("lets a late deposit cover %s", (_, cap, before, after) => {
    const raised: Scenario = {
      changes: [["2027-01-05", weekly(140, cap)]],
      deposits: [["2027-01-20", 500]],
      first: weekly(100, cap),
    };
    expect(figuresOn("2027-01-19", raised).left).toBe(before);
    expect(figuresOn("2027-01-20", raised).left).toBe(after);
  });

  it("keeps money past its cap for its own short weeks first", () => {
    // $100 is unspent on January 31, and February's first week has $82.16.
    const uncarried: Scenario = { first: weekly(100, 0) };
    expect(figuresOn("2027-01-31", uncarried)).toMatchObject({
      held: 182.16,
      rent: 300,
    });
    expect(figuresOn("2027-02-01", uncarried)).toMatchObject({
      held: 182.16,
      left: 100,
      rent: 300,
    });
  });

  it("spends a week's own money before what was carried over", () => {
    const lowered: Scenario = {
      changes: [["2027-01-13", weekly(60)]],
      first: weekly(100),
      spending: [["2027-01-12", 80]],
    };
    const before = figuresOn("2027-01-13", { ...lowered, changes: [] });
    const after = figuresOn("2027-01-13", lowered);
    expect(before.left).toBe(120);
    expect(after).toMatchObject({ carriedOver: 100, left: 100 });
    // $20 of this week, $40 of each of two later ones, $32.84 of the buffer.
    expect(before.held - after.held).toBeCloseTo(132.84, 2);
  });

  it("gives back no more than it holds", () => {
    const lowered: Scenario = {
      changes: [["2027-01-06", weekly(60)]],
      first: weekly(100),
      spending: [["2027-01-05", 480]],
    };
    expect(figuresOn("2027-01-06", lowered)).toMatchObject({
      held: 0,
      left: -380,
      rent: 2.16,
    });
  });

  it("counts spending since the new start in a week a move begins", () => {
    // Weeks from Wednesday the 13th, chosen on the 14th.
    const cadence = weeksCadence(1, "2027-01-13", "2027-01-14");
    const moved: Scenario = {
      changes: [["2027-01-14", { amount: 100, cadence }]],
      first: weekly(100),
      spending: [
        ["2027-01-05", 100],
        ["2027-01-12", 90],
        ["2027-01-13", 30],
      ],
    };
    expect(figuresOn("2027-01-14", { ...moved, changes: [] }).left).toBe(-20);
    expect(figuresOn("2027-01-14", moved).left).toBe(70);
  });

  it("starts a week early with money set aside for later ones", () => {
    const cadence = weeksCadence(1, "2027-01-13", "2027-01-13");
    const usual: Scenario = {
      first: weekly(100),
      spending: [
        ["2027-01-05", 100],
        ["2027-01-12", 150],
      ],
    };
    const moved: Scenario = {
      ...usual,
      changes: [["2027-01-13", { amount: 100, cadence }]],
    };
    const leftAndHeld = (scenario: Scenario) =>
      (["2027-01-13", "2027-01-18", "2027-01-20", "2027-01-27"] as const).map(
        (day) => {
          const { held, left } = figuresOn(day, scenario);
          return [left, held];
        },
      );
    expect(leftAndHeld(usual)).toEqual([
      [-50, 232.16],
      [50, 232.16],
      [50, 232.16],
      [150, 232.16],
    ]);
    expect(leftAndHeld(moved)).toEqual([
      [50, 232.16],
      [50, 232.16],
      [150, 232.16],
      // Its last week gets the $82.16 that was kept for a longer month.
      [232.16, 232.16],
    ]);
  });

  it("treats a change on the day it is created as always there", () => {
    const changedOn = (day: "2027-01-04" | "2027-01-05", amount: number) =>
      figuresOn(day, {
        changes: [[day, weekly(amount)]],
        first: weekly(100),
        spending: amount < 100 ? [[CREATED, 90]] : [],
      });
    expect(changedOn("2027-01-04", 60)).toMatchObject({ left: -30, rent: 0 });
    expect(changedOn("2027-01-05", 60).left).toBe(0);
    expect(changedOn("2027-01-04", 140).left).toBe(140);
    expect(changedOn("2027-01-05", 140).left).toBe(100);
  });

  it("uses what it holds at once for a dearer repeat", () => {
    const cadence = twiceMonthlyCadence(4, 18, "2027-01-05");
    const dearer: Scenario = {
      changes: [["2027-01-05", { amount: 400, cadence }]],
      first: weekly(100),
      spending: [["2027-01-06", 400]],
    };
    expect(figuresOn("2027-01-05", dearer).left).toBe(400);
    expect(figuresOn("2027-01-18", dearer).left).toBe(82.16);
  });
});
