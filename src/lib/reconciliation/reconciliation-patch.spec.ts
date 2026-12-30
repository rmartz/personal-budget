import { describe, expect, it } from "vitest";

import {
  cardBalancesPatch,
  patchPaths,
  reconciliationPatchSchema,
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

  it("refuses an amount already invested, which recorded trades replace", () => {
    expect(
      reconciliationPatchSchema.safeParse({ alreadyInvestedThisMonth: 250 })
        .success,
    ).toBe(false);
  });

  it("still clears an amount already invested entered before trades", () => {
    expect(
      reconciliationPatchSchema.safeParse({ alreadyInvestedThisMonth: null })
        .success,
    ).toBe(true);
  });

  it("refuses the monthly Bill amounts a tab from before #1291 sends", () => {
    expect(
      reconciliationPatchSchema.safeParse({
        accountBalances: { a1: 5 },
        expenseAmounts: { rent: 5 },
      }).success,
    ).toBe(false);
  });

  it("accepts a negative account balance", () => {
    expect(
      reconciliationPatchSchema.safeParse({ accountBalances: { a1: -5 } })
        .success,
    ).toBe(true);
  });
});

describe("patchPaths", () => {
  it("names each amount by its path", () => {
    expect(
      patchPaths({
        accountBalances: { a1: 1500 },
        holdingBalances: { h1: 90 },
      }),
    ).toEqual({ "accountBalances/a1": 1500, "holdingBalances/h1": 90 });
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

describe("cardBalancesPatch", () => {
  it("sends only the balances that changed", () => {
    expect(cardBalancesPatch("c1", { totalBalance: 730 })).toEqual({
      cardBalances: { c1: { totalBalance: 730 } },
    });
  });

  it("sends both balances when both changed", () => {
    expect(
      cardBalancesPatch("c1", { statementBalance: 0, totalBalance: 90 }),
    ).toEqual({
      cardBalances: { c1: { statementBalance: 0, totalBalance: 90 } },
    });
  });

  it("sends a cleared balance as null", () => {
    expect(cardBalancesPatch("c1", { statementBalance: null })).toEqual({
      cardBalances: { c1: { statementBalance: null } },
    });
  });
});

describe("paidBillPayments (#1352)", () => {
  it.each([
    ["marks a payment paid", true, true],
    [
      "marks one not paid",
      { accountId: "checking", enteredOn: "2026-12-06" },
      true,
    ],
    ["refuses not paid without its balance", false, false],
    ["takes a mark away with null", null, true],
    ["refuses anything else", 1, false],
  ])("%s", (_name, mark, valid) => {
    expect(
      reconciliationPatchSchema.safeParse({
        paidBillPayments: { "rent_2026-12-01": mark },
      }).success,
    ).toBe(valid);
  });

  it("names each payment by its own path", () => {
    expect(
      patchPaths({
        paidBillPayments: { "phone_2026-12-01": null, "rent_2026-12-01": true },
      }),
    ).toEqual({
      "paidBillPayments/phone_2026-12-01": null,
      "paidBillPayments/rent_2026-12-01": true,
    });
  });
});
