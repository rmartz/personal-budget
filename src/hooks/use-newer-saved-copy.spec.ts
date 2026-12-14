import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  type ReconciliationExpense,
  ReconciliationExpenseType,
} from "@/lib/firebase/schema/reconciliation-expenses";
import {
  makeReconciliation,
  makeSaveReconciliationInput,
} from "@/lib/reconciliation/fixtures";

import {
  type NewerSavedCopyOptions,
  useNewerSavedCopy,
} from "./use-newer-saved-copy";

afterEach(cleanup);

const opened = makeReconciliation();
const newer = makeReconciliation({
  accountBalances: { "account-a": 6200 },
  savedAt: new Date(opened.savedAt.getTime() + 60_000),
});
const edited = makeSaveReconciliationInput({
  accountBalances: { "account-a": 5500 },
});

/** An edited month that was then saved elsewhere. */
function makeOptions(
  overrides: Partial<NewerSavedCopyOptions> = {},
): NewerSavedCopyOptions {
  return {
    continueFromSaved: vi.fn(),
    entries: edited,
    expenses: [],
    isReady: true,
    lastSaved: undefined,
    loadSaved: vi.fn(),
    monthKey: "uid-1:2026-11",
    saved: newer,
    startedFrom: opened,
    wasSaveStored: false,
    ...overrides,
  };
}

/** Renders the hook as if its calls had taken effect, so it settles. */
function renderNewerCopy(overrides: Partial<NewerSavedCopyOptions> = {}) {
  const options = makeOptions(overrides);
  const settle = () => {
    options.startedFrom = options.saved;
  };
  vi.mocked(options.loadSaved).mockImplementation(settle);
  vi.mocked(options.continueFromSaved).mockImplementation(settle);
  const { rerender, result } = renderHook(() => useNewerSavedCopy(options));
  return { options, rerender, result };
}

describe("useNewerSavedCopy", () => {
  it("asks when the newer copy would drop an edit", () => {
    expect(renderNewerCopy().result.current).toBe(true);
  });

  it("doesn't ask when the month hasn't been saved again", () => {
    expect(renderNewerCopy({ saved: opened }).result.current).toBe(false);
  });

  it("waits until the page is ready", () => {
    expect(renderNewerCopy({ isReady: false }).result.current).toBe(false);
  });

  it("carries on from this page's own save", () => {
    const { options } = renderNewerCopy({ lastSaved: newer });
    expect(options.continueFromSaved).toHaveBeenCalled();
  });

  it("keeps edits made during this page's own save", () => {
    const { options } = renderNewerCopy({ lastSaved: newer });
    expect(options.loadSaved).not.toHaveBeenCalled();
  });

  it("keeps later edits after its own save seemed to fail", () => {
    const { options } = renderNewerCopy({ wasSaveStored: true });
    expect(options.continueFromSaved).toHaveBeenCalled();
  });

  it("keeps a value put back after its own save seemed to fail", () => {
    const { options } = renderNewerCopy({
      entries: makeSaveReconciliationInput(),
      wasSaveStored: true,
    });
    expect(options.loadSaved).not.toHaveBeenCalled();
  });

  const rent: ReconciliationExpense = {
    id: "rent",
    isFixed: true,
    name: "Rent",
    type: ReconciliationExpenseType.StatementBalance,
    typicalAmount: 1800,
  };

  it.each([
    ["nothing was edited", { entries: makeSaveReconciliationInput() }],
    [
      "the same values were entered",
      {
        entries: makeSaveReconciliationInput({
          accountBalances: newer.accountBalances,
        }),
      },
    ],
    [
      "only a fixed expense's amount differs",
      {
        entries: makeSaveReconciliationInput({ expenseAmounts: {} }),
        expenses: [rent],
        saved: {
          ...opened,
          expenseAmounts: { rent: 1800 },
          savedAt: newer.savedAt,
        },
        startedFrom: undefined,
      },
    ],
  ])("loads the newer copy when %s", (_name, overrides) => {
    const { options } = renderNewerCopy(overrides);
    expect(options.loadSaved).toHaveBeenCalled();
  });

  it.each([
    ["the original values", opened],
    ["the newer ones", newer],
  ])("keeps asking when typing passes through %s", (_name, copy) => {
    const { options, rerender, result } = renderNewerCopy();
    options.entries = makeSaveReconciliationInput({
      accountBalances: copy.accountBalances,
    });
    rerender();
    expect(result.current).toBe(true);
  });
});
