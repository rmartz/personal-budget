import { describe, expect, it } from "vitest";

import { makeReconciliation, makeReconciliationResult } from "./fixtures";
import {
  hasEntries,
  matchesSaved,
  type ReconciliationEntryValues,
  toSaveReconciliationInput,
} from "./save-reconciliation";

function makeEntries(
  overrides: Partial<ReconciliationEntryValues> = {},
): ReconciliationEntryValues {
  return {
    accountBalances: { "account-a": 1500 },
    alreadyInvestedThisMonth: 130,
    expenseAmounts: { "expense-a": 240 },
    holdingBalances: { "holding-a": 6650 },
    ...overrides,
  };
}

describe("toSaveReconciliationInput", () => {
  it("leaves out blank values", () => {
    const input = toSaveReconciliationInput(
      makeEntries({
        accountBalances: { "account-a": 700, "account-b": undefined },
      }),
      undefined,
    );
    expect(input.accountBalances).toEqual({ "account-a": 700 });
  });

  it("includes the result when there is one", () => {
    const result = makeReconciliationResult({ recommendedInvestment: 75 });
    expect(toSaveReconciliationInput(makeEntries(), result).result).toEqual(
      result,
    );
  });

  it("leaves the result out when the entries are incomplete", () => {
    expect(
      "result" in toSaveReconciliationInput(makeEntries(), undefined),
    ).toBe(false);
  });
});

describe("matchesSaved", () => {
  const savedResult = makeReconciliation().result;

  it("detects a result that changed with the entries unchanged", () => {
    expect(
      matchesSaved(
        makeEntries(),
        makeReconciliationResult({ recommendedInvestment: 999 }),
        makeReconciliation(),
      ),
    ).toBe(false);
  });

  it("detects a result now complete that was saved without one", () => {
    expect(
      matchesSaved(
        makeEntries(),
        makeReconciliationResult(),
        makeReconciliation({ result: undefined }),
      ),
    ).toBe(false);
  });

  it("matches a result whose holdings are listed in another order", () => {
    const allocations = [
      { accountId: "holding-a", allocatedAmount: 200 },
      { accountId: "holding-b", allocatedAmount: 120 },
    ];
    expect(
      matchesSaved(
        makeEntries(),
        makeReconciliationResult({
          holdingAllocations: [...allocations].reverse(),
        }),
        makeReconciliation({
          result: makeReconciliationResult({ holdingAllocations: allocations }),
        }),
      ),
    ).toBe(true);
  });

  it("matches the entries the month was saved with", () => {
    expect(matchesSaved(makeEntries(), savedResult, makeReconciliation())).toBe(
      true,
    );
  });

  it("ignores blank values", () => {
    expect(
      matchesSaved(
        makeEntries({
          holdingBalances: { "holding-a": 6650, "holding-b": undefined },
        }),
        savedResult,
        makeReconciliation(),
      ),
    ).toBe(true);
  });

  it("detects a changed amount", () => {
    expect(
      matchesSaved(
        makeEntries({ expenseAmounts: { "expense-a": 260 } }),
        savedResult,
        makeReconciliation(),
      ),
    ).toBe(false);
  });

  it("detects an added amount", () => {
    expect(
      matchesSaved(
        makeEntries({ accountBalances: { "account-a": 1500, "account-b": 5 } }),
        savedResult,
        makeReconciliation(),
      ),
    ).toBe(false);
  });

  it("detects a cleared amount", () => {
    expect(
      matchesSaved(
        makeEntries({ holdingBalances: { "holding-a": undefined } }),
        savedResult,
        makeReconciliation(),
      ),
    ).toBe(false);
  });

  it("detects a changed amount already invested", () => {
    expect(
      matchesSaved(
        makeEntries({ alreadyInvestedThisMonth: 0 }),
        savedResult,
        makeReconciliation(),
      ),
    ).toBe(false);
  });
});

describe("hasEntries", () => {
  const blank: ReconciliationEntryValues = {
    accountBalances: { "account-a": undefined },
    alreadyInvestedThisMonth: 0,
    expenseAmounts: {},
    holdingBalances: {},
  };

  it("is false when nothing has been entered", () => {
    expect(hasEntries(blank)).toBe(false);
  });

  it("is true once a balance is entered", () => {
    expect(hasEntries({ ...blank, holdingBalances: { "holding-a": 0 } })).toBe(
      true,
    );
  });

  it("is true once an amount already invested is entered", () => {
    expect(hasEntries({ ...blank, alreadyInvestedThisMonth: 40 })).toBe(true);
  });
});
