import { describe, expect, it } from "vitest";

import { makeReconciliation, makeReconciliationResult } from "./fixtures";
import {
  entriesMatchSaved,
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

describe("entriesMatchSaved", () => {
  it("matches the entries the month was saved with", () => {
    expect(entriesMatchSaved(makeEntries(), makeReconciliation())).toBe(true);
  });

  it("ignores blank values", () => {
    expect(
      entriesMatchSaved(
        makeEntries({
          holdingBalances: { "holding-a": 6650, "holding-b": undefined },
        }),
        makeReconciliation(),
      ),
    ).toBe(true);
  });

  it("detects a changed amount", () => {
    expect(
      entriesMatchSaved(
        makeEntries({ expenseAmounts: { "expense-a": 260 } }),
        makeReconciliation(),
      ),
    ).toBe(false);
  });

  it("detects an added amount", () => {
    expect(
      entriesMatchSaved(
        makeEntries({ accountBalances: { "account-a": 1500, "account-b": 5 } }),
        makeReconciliation(),
      ),
    ).toBe(false);
  });

  it("detects a cleared amount", () => {
    expect(
      entriesMatchSaved(
        makeEntries({ holdingBalances: { "holding-a": undefined } }),
        makeReconciliation(),
      ),
    ).toBe(false);
  });

  it("detects a changed amount already invested", () => {
    expect(
      entriesMatchSaved(
        makeEntries({ alreadyInvestedThisMonth: 0 }),
        makeReconciliation(),
      ),
    ).toBe(false);
  });
});
