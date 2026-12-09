import { describe, expect, it } from "vitest";

import {
  currentReconciliationMonth,
  isReconciliationMonth,
} from "./reconciliation-month";

describe("isReconciliationMonth", () => {
  it("accepts a YYYY-MM month", () => {
    expect(isReconciliationMonth("2026-12")).toBe(true);
  });

  it("rejects a month number out of range", () => {
    expect(isReconciliationMonth("2026-13")).toBe(false);
  });

  it("rejects a full date", () => {
    expect(isReconciliationMonth("2026-12-01")).toBe(false);
  });
});

describe("currentReconciliationMonth", () => {
  it("formats the given date's local month with a leading zero", () => {
    expect(currentReconciliationMonth(new Date(2026, 2, 15))).toBe("2026-03");
  });
});
