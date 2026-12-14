import { describe, expect, it } from "vitest";

import {
  makeReconciliation,
  makeReconciliationResult,
  makeSaveReconciliationInput,
} from "./fixtures";
import {
  savedMonthStatus,
  type SavedMonthStatusOptions,
} from "./saved-month-status";

const todaysResult = makeReconciliationResult({ recommendedInvestment: 875 });

/** A saved month with no entry edited, whose result would differ today. */
function makeOptions(
  overrides: Partial<SavedMonthStatusOptions> = {},
): SavedMonthStatusOptions {
  return {
    currentMonth: "2026-11",
    entries: makeSaveReconciliationInput(),
    expenses: [],
    figuresAreCurrent: true,
    month: "2026-11",
    result: todaysResult,
    saved: makeReconciliation(),
    ...overrides,
  };
}

const editedEntries = makeSaveReconciliationInput({
  accountBalances: { "account-a": 1 },
});

describe("savedMonthStatus", () => {
  it.each([
    ["canUpdate", "for the current month", {}],
    ["differs", "for a past month", { currentMonth: "2026-12" }],
    ["needsValues", "while values are missing", { result: undefined }],
    [undefined, "once an entry is edited", { entries: editedEntries }],
    [
      undefined,
      "when today's is the same",
      { result: makeReconciliationResult() },
    ],
  ])("gives %s as the difference %s", (difference, _name, overrides) => {
    expect(savedMonthStatus(makeOptions(overrides)).savedResultDifference).toBe(
      difference,
    );
  });

  it.each([
    ["offers", true],
    ["doesn't offer", false],
  ])("%s an update when figuresAreCurrent is %s", (_name, isCurrent) => {
    expect(
      savedMonthStatus(makeOptions({ figuresAreCurrent: isCurrent }))
        .canUpdateResult,
    ).toBe(isCurrent);
  });

  it.each([
    ["an edited entry", { entries: editedEntries }, true],
    ["no edit", {}, false],
    ["entries in a never-saved month", { saved: undefined }, true],
  ])("reports unsaved changes for %s", (_name, overrides, expected) => {
    expect(savedMonthStatus(makeOptions(overrides)).hasUnsavedChanges).toBe(
      expected,
    );
  });
});
