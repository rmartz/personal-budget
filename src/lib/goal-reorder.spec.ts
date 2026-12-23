import { describe, expect, it } from "vitest";

import { groupRanks, reorderedPriorities } from "@/lib/goal-reorder";

const asObject = (map: Map<string, number> | undefined) =>
  map === undefined ? undefined : Object.fromEntries(map);

describe("reorderedPriorities", () => {
  const group = [
    { id: "a", priority: 3 },
    { id: "b", priority: 4 },
    { id: "c", priority: 5 },
    { id: "d", priority: 6 },
  ];

  it("moves an item down, shifting only the items it passes", () => {
    expect(
      asObject(reorderedPriorities(group, "a", ["b", "c", "a", "d"])),
    ).toEqual({ a: 5, b: 3, c: 4, d: 6 });
  });

  it("moves an item up to first place", () => {
    expect(
      asObject(reorderedPriorities(group, "d", ["d", "a", "b", "c"])),
    ).toEqual({ a: 4, b: 5, c: 6, d: 3 });
  });

  it("reuses the group's own numbers, gaps included", () => {
    const gappy = [
      { id: "a", priority: 2 },
      { id: "b", priority: 7 },
    ];
    expect(asObject(reorderedPriorities(gappy, "b", ["b", "a"]))).toEqual({
      a: 7,
      b: 2,
    });
  });

  it("keeps a tie the moved item passes tied", () => {
    const tied = [
      { id: "a", priority: 1 },
      { id: "b", priority: 2 },
      { id: "c", priority: 2 },
    ];
    expect(asObject(reorderedPriorities(tied, "a", ["b", "c", "a"]))).toEqual({
      a: 2,
      b: 1,
      c: 1,
    });
  });

  it("places an item dropped inside a tie after that tie", () => {
    const tied = [
      { id: "a", priority: 1 },
      { id: "b", priority: 1 },
      { id: "c", priority: 2 },
    ];
    expect(asObject(reorderedPriorities(tied, "c", ["a", "c", "b"]))).toEqual({
      a: 1,
      b: 1,
      c: 2,
    });
  });

  it("numbers one more rank past the largest when the moved item left a tie", () => {
    const tied = [
      { id: "a", priority: 4 },
      { id: "b", priority: 4 },
      { id: "c", priority: 5 },
    ];
    expect(asObject(reorderedPriorities(tied, "a", ["b", "c", "a"]))).toEqual({
      a: 6,
      b: 4,
      c: 5,
    });
  });

  it("refuses an order whose ids differ from the group's", () => {
    expect(reorderedPriorities(group, "a", ["b", "c", "a"])).toBeUndefined();
  });

  it("refuses an order with an id the group lacks", () => {
    expect(
      reorderedPriorities(group, "a", ["b", "c", "a", "x"]),
    ).toBeUndefined();
  });

  it("refuses an order the others' priorities no longer follow", () => {
    expect(
      reorderedPriorities(group, "a", ["c", "b", "a", "d"]),
    ).toBeUndefined();
  });

  it("refuses a moved id outside the group", () => {
    expect(
      reorderedPriorities(group, "x", ["a", "b", "c", "d"]),
    ).toBeUndefined();
  });
});

describe("groupRanks", () => {
  it("numbers distinct priorities from 1, sharing a place for a tie", () => {
    expect(
      asObject(
        groupRanks([
          { id: "a", priority: 3 },
          { id: "b", priority: 5 },
          { id: "c", priority: 5 },
          { id: "d", priority: 9 },
        ]),
      ),
    ).toEqual({ a: 1, b: 2, c: 2, d: 3 });
  });
});
