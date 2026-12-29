import { describe, expect, it } from "vitest";

import {
  GOALS_SORT_PARAM,
  parseGoalsSort,
  sortGoals,
  withGoalsSort,
} from "@/components/goals/goals-sort";
import type { GoalOwnEta } from "@/lib/goal-own-eta";

const goal = (id: string, ledgerId = "ledger-a") => ({
  id,
  ledgerId,
  name: id,
});

const LEDGER_NAMES = { "ledger-a": "Alpha", "ledger-b": "Beta" };

describe("parseGoalsSort", () => {
  it("reads By ETA from the URL", () => {
    expect(parseGoalsSort("eta")).toBe("eta");
  });

  it("sorts by priority when the URL names no sort, or an unknown one", () => {
    expect(parseGoalsSort(null)).toBe("priority");
    expect(parseGoalsSort("soonest")).toBe("priority");
  });
});

describe("withGoalsSort", () => {
  it("names By ETA in the sort parameter, keeping the others", () => {
    const params = withGoalsSort(new URLSearchParams("ledger=a"), "eta");
    expect(params.get(GOALS_SORT_PARAM)).toBe("eta");
    expect(params.get("ledger")).toBe("a");
  });

  it("leaves the default sort out of the URL", () => {
    const params = withGoalsSort(new URLSearchParams("sort=eta"), "priority");
    expect(params.toString()).toBe("");
  });
});

describe("sortGoals", () => {
  it("sorts by ledger name, then rank, by priority", () => {
    const goals = [goal("b1", "ledger-b"), goal("a2"), goal("a1")];
    const ranks = new Map([
      ["a1", 1],
      ["a2", 2],
      ["b1", 1],
    ]);
    const sorted = sortGoals({
      etas: new Map(),
      goals,
      ledgerNames: LEDGER_NAMES,
      ranks,
      sort: "priority",
    });
    expect(sorted.map((g) => g.id)).toEqual(["a1", "a2", "b1"]);
  });

  it("sorts the soonest first by ETA, with funded and undated goals last", () => {
    const etas = new Map<string, GoalOwnEta>([
      ["late", { kind: "eta", date: new Date(2027, 5, 1) }],
      ["none", { kind: "no-rate" }],
      ["soon", { kind: "eta", date: new Date(2026, 8, 1) }],
      ["done", { kind: "funded" }],
    ]);
    const sorted = sortGoals({
      etas,
      goals: [goal("none"), goal("late"), goal("soon"), goal("done")],
      ledgerNames: LEDGER_NAMES,
      ranks: new Map(),
      sort: "eta",
    });
    expect(sorted.map((g) => g.id)).toEqual(["soon", "late", "done", "none"]);
  });

  it("keeps two ledgers with one name apart, by priority", () => {
    const sorted = sortGoals({
      etas: new Map(),
      goals: [
        goal("b1", "ledger-b"),
        goal("a2"),
        goal("b2", "ledger-b"),
        goal("a1"),
      ],
      ledgerNames: { "ledger-a": "Home", "ledger-b": "Home" },
      ranks: new Map([
        ["a1", 1],
        ["a2", 2],
        ["b1", 1],
        ["b2", 2],
      ]),
      sort: "priority",
    });
    expect(sorted.map((g) => g.id)).toEqual(["a1", "a2", "b1", "b2"]);
  });

  it("keeps the priority order among goals with no date", () => {
    const etas = new Map<string, GoalOwnEta>([
      ["a2", { kind: "no-rate" }],
      ["a1", { kind: "no-history" }],
    ]);
    const sorted = sortGoals({
      etas,
      goals: [goal("a2"), goal("a1")],
      ledgerNames: LEDGER_NAMES,
      ranks: new Map([
        ["a1", 1],
        ["a2", 2],
      ]),
      sort: "eta",
    });
    expect(sorted.map((g) => g.id)).toEqual(["a1", "a2"]);
  });
});
