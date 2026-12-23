import { describe, expect, it } from "vitest";

import {
  firebaseToHoldingValue,
  holdingValueKey,
  holdingValueToFirebase,
} from "@/lib/firebase/schema/holding-values";
import { makeHoldingValue } from "@/lib/investment-trades/fixtures";

describe("holding values schema", () => {
  it("reads back what it writes", () => {
    const { id, ...entry } = makeHoldingValue({ value: 4321.09 });
    expect(firebaseToHoldingValue(id, holdingValueToFirebase(entry))).toEqual({
      ...entry,
      id,
    });
  });

  it("refuses a value with no day", () => {
    expect(() =>
      firebaseToHoldingValue("x", {
        holdingId: "stocks",
        recordedAt: "2026-12-20T18:00:00.000Z",
        value: 10,
      }),
    ).toThrow();
  });

  it("keys a value by its day, then its holding", () => {
    expect(holdingValueKey("2026-12-20", "stocks")).toBe("2026-12-20_stocks");
  });
});
