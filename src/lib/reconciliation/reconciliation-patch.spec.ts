import { describe, expect, it } from "vitest";

import { makeReconciliation } from "@/lib/reconciliation/fixtures";
import {
  patchPaths,
  reconciliationPatchSchema,
  storedEntries,
} from "@/lib/reconciliation/reconciliation-patch";

describe("reconciliationPatchSchema", () => {
  it("accepts a single field", () => {
    expect(
      reconciliationPatchSchema.safeParse({ accountBalances: { a1: 1500 } })
        .success,
    ).toBe(true);
  });

  it("accepts null to clear a field", () => {
    expect(
      reconciliationPatchSchema.safeParse({
        cardBalances: { c1: { totalBalance: null } },
      }).success,
    ).toBe(true);
  });

  it("refuses an id that isn't a single RTDB key", () => {
    expect(
      reconciliationPatchSchema.safeParse({ holdingBalances: { "a/b": 1 } })
        .success,
    ).toBe(false);
  });

  it("refuses a field it doesn't know", () => {
    expect(
      reconciliationPatchSchema.safeParse({ result: { amount: 1 } }).success,
    ).toBe(false);
  });

  it("refuses a negative amount already invested", () => {
    expect(
      reconciliationPatchSchema.safeParse({ alreadyInvestedThisMonth: -5 })
        .success,
    ).toBe(false);
  });
});

describe("patchPaths", () => {
  it("names each amount by its path", () => {
    expect(
      patchPaths({ accountBalances: { a1: 1500 }, expenseAmounts: { e1: 90 } }),
    ).toEqual({ "accountBalances/a1": 1500, "expenseAmounts/e1": 90 });
  });

  it("names each card balance by its own path", () => {
    expect(
      patchPaths({ cardBalances: { c1: { totalBalance: null } } }),
    ).toEqual({ "cardBalances/c1/totalBalance": null });
  });

  it("keeps a cleared amount already invested as null", () => {
    expect(patchPaths({ alreadyInvestedThisMonth: null })).toEqual({
      alreadyInvestedThisMonth: null,
    });
  });
});

describe("storedEntries", () => {
  it("counts a month with nothing stored as blank", () => {
    expect(storedEntries(undefined)).toEqual({
      accountBalances: {},
      alreadyInvestedThisMonth: 0,
      cardBalances: {},
      expenseAmounts: {},
      holdingBalances: {},
    });
  });

  it("counts an amount already invested not yet entered as nothing", () => {
    expect(
      storedEntries(makeReconciliation({ alreadyInvestedThisMonth: undefined }))
        .alreadyInvestedThisMonth,
    ).toBe(0);
  });
});
