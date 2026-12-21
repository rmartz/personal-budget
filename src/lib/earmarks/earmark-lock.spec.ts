import { describe, expect, it } from "vitest";

import { isEarmarkFrozenOn, latestMoveOut } from "@/lib/earmarks/earmark-lock";

describe("latestMoveOut", () => {
  it("is undefined when no goal moved out", () => {
    expect(latestMoveOut([{}, { deletedAt: "2026-03-15" }])).toBeUndefined();
  });

  it("is the latest day a goal moved out", () => {
    expect(
      latestMoveOut([
        { movedGoalId: "bike", deletedAt: "2026-03-15" },
        { movedGoalId: "car", deletedAt: "2026-05-02" },
        { movedGoalId: "boat", deletedAt: "2026-04-10" },
      ]),
    ).toBe("2026-05-02");
  });

  it("ignores a deleted goal that didn't move", () => {
    expect(
      latestMoveOut([
        { movedGoalId: "bike", deletedAt: "2026-03-15" },
        { deletedAt: "2026-06-01" },
      ]),
    ).toBe("2026-03-15");
  });
});

describe("isEarmarkFrozenOn", () => {
  it("freezes a deposit dated on the move", () => {
    expect(isEarmarkFrozenOn("2026-03-15", "2026-03-15")).toBe(true);
  });

  it("leaves a deposit dated after the move free", () => {
    expect(isEarmarkFrozenOn("2026-03-16", "2026-03-15")).toBe(false);
  });

  it("leaves every deposit free when no goal moved out", () => {
    expect(isEarmarkFrozenOn("2020-01-01", undefined)).toBe(false);
  });
});
