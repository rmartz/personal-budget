import { describe, expect, it } from "vitest";

import {
  normalizeTargets,
  validateAllocationRatios,
} from "@/lib/reconciliation/allocation-validation";

describe("validateAllocationRatios — valid inputs", () => {
  it("returns true when ratios sum to exactly 100", () => {
    expect(
      validateAllocationRatios([
        { targetPercent: 60 },
        { targetPercent: 30 },
        { targetPercent: 10 },
      ]),
    ).toBe(true);
  });

  it("returns true for a single account at 100%", () => {
    expect(validateAllocationRatios([{ targetPercent: 100 }])).toBe(true);
  });

  it("returns true when floating-point ratios sum to within the strict tolerance", () => {
    // 33.333 + 33.333 + 33.333 = 99.999 — 0.001 away from 100, within the < 0.01 threshold
    expect(
      validateAllocationRatios([
        { targetPercent: 33.333 },
        { targetPercent: 33.333 },
        { targetPercent: 33.333 },
      ]),
    ).toBe(true);
  });
});

describe("validateAllocationRatios — invalid inputs", () => {
  it("returns false when ratios sum to less than 100", () => {
    expect(
      validateAllocationRatios([{ targetPercent: 60 }, { targetPercent: 30 }]),
    ).toBe(false);
  });

  it("returns false when ratios sum to more than 100", () => {
    expect(
      validateAllocationRatios([
        { targetPercent: 60 },
        { targetPercent: 30 },
        { targetPercent: 15 },
      ]),
    ).toBe(false);
  });

  it("returns false when the array is empty", () => {
    expect(validateAllocationRatios([])).toBe(false);
  });

  it("returns false when ratios are close but outside tolerance", () => {
    // sum = 99.9 — 0.1 away from 100, outside the strict < 0.01 threshold
    expect(
      validateAllocationRatios([
        { targetPercent: 49.9 },
        { targetPercent: 50 },
      ]),
    ).toBe(false);
  });

  it("returns false when ratios are exactly at the tolerance boundary", () => {
    // 50.005 + 50.005 = 100.01 — exactly 0.01 away; the boundary is exclusive (< not <=)
    expect(
      validateAllocationRatios([
        { targetPercent: 50.005 },
        { targetPercent: 50.005 },
      ]),
    ).toBe(false);
  });
});

describe("normalizeTargets", () => {
  const targets = (ratios: { targetPercent: number }[]) =>
    normalizeTargets(ratios).map(({ targetPercent }) => targetPercent);

  it("scales targets totalling 120% down to their shares", () => {
    expect(targets([{ targetPercent: 60 }, { targetPercent: 60 }])).toEqual([
      50, 50,
    ]);
  });

  it("scales targets totalling 80% up to their shares", () => {
    expect(targets([{ targetPercent: 40 }, { targetPercent: 40 }])).toEqual([
      50, 50,
    ]);
  });

  it("leaves targets totalling 100% as they are", () => {
    expect(targets([{ targetPercent: 70 }, { targetPercent: 30 }])).toEqual([
      70, 30,
    ]);
  });

  it("leaves decimal targets totalling 100% exactly as set", () => {
    expect(
      targets([{ targetPercent: 12.25 }, { targetPercent: 87.75 }]),
    ).toEqual([12.25, 87.75]);
  });

  it("leaves targets totalling 0% as they are", () => {
    expect(targets([{ targetPercent: 0 }, { targetPercent: 0 }])).toEqual([
      0, 0,
    ]);
  });

  it("keeps each holding's other fields", () => {
    expect(normalizeTargets([{ id: "bonds", targetPercent: 30 }])[0]?.id).toBe(
      "bonds",
    );
  });
});
