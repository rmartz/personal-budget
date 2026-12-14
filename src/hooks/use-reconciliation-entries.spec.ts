import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  makeReconciliation,
  makeSaveReconciliationInput,
} from "@/lib/reconciliation/fixtures";

import { useReconciliationEntries } from "./use-reconciliation-entries";

const saved = makeReconciliation({
  accountBalances: { checking: 5000 },
  expenseAmounts: { rent: 1800 },
});

function renderEntries(month: string, isFetching = false) {
  return renderHook(
    (props: { isFetching: boolean }) =>
      useReconciliationEntries({
        month,
        savedQuery: { data: saved, isFetching: props.isFetching },
        uid: "uid-1",
      }),
    { initialProps: { isFetching } },
  );
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-05-15T12:00:00") });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useReconciliationEntries", () => {
  it("starts from the saved values", () => {
    const { result } = renderEntries("2026-05");
    expect(result.current.entries.accountBalances).toEqual({ checking: 5000 });
  });

  it("waits for a refetch before loading the saved values", () => {
    const { result } = renderEntries("2026-05", true);
    expect(result.current.isLoaded).toBe(false);
  });

  it("loads the saved values once the refetch ends", () => {
    const { rerender, result } = renderEntries("2026-05", true);
    rerender({ isFetching: false });
    expect(result.current.entries.accountBalances).toEqual({ checking: 5000 });
  });

  it("drops edits when the month is loaded again", () => {
    const { result } = renderEntries("2026-05");
    act(() => {
      result.current.setAccountBalances({ checking: 1 });
    });
    act(() => {
      result.current.reload();
    });
    expect(result.current.entries.accountBalances).toEqual({ checking: 5000 });
  });

  it.each([
    ["keeps a past month's", "2026-04", { rent: 1800 }],
    ["doesn't keep the current month's", "2026-05", undefined],
    ["doesn't keep a later month's", "2026-06", undefined],
  ])("%s saved expense amounts", (_name, month, kept) => {
    const { result } = renderEntries(month);
    expect(result.current.entries.keptExpenseAmounts).toEqual(kept);
  });
});

describe("useReconciliationEntries — keeping edits over a newer copy", () => {
  const opened = makeReconciliation({
    accountBalances: { edited: 10, other: 11 },
    alreadyInvestedThisMonth: 12,
    cardBalances: { visa: { statementBalance: 13, totalBalance: 14 } },
    expenseAmounts: { edited: 15, other: 16 },
    holdingBalances: { edited: 17, other: 18 },
  });
  const newer = makeReconciliation({
    accountBalances: { edited: 20, other: 21 },
    alreadyInvestedThisMonth: 22,
    cardBalances: { visa: { statementBalance: 23, totalBalance: 24 } },
    expenseAmounts: { edited: 25, other: 26 },
    holdingBalances: { edited: 27, other: 28 },
    savedAt: new Date(opened.savedAt.getTime() + 60_000),
  });

  type Entries = ReturnType<typeof useReconciliationEntries>;

  /** Makes the edit, then keeps it over the newer saved copy. */
  function editThenKeep(edit: (entries: Entries) => void) {
    const { rerender, result } = renderHook(
      (data: typeof opened) =>
        useReconciliationEntries({
          month: "2026-05",
          savedQuery: { data, isFetching: false },
          uid: "uid-1",
        }),
      { initialProps: opened },
    );
    act(() => {
      edit(result.current);
    });
    rerender(newer);
    act(() => {
      result.current.keepEdits();
    });
    return result.current;
  }

  function editEachGroup(entries: Entries) {
    entries.setAccountBalances((prev) => ({ ...prev, edited: 30 }));
    entries.setCardBalances({
      visa: { statementBalance: 33, totalBalance: 14 },
    });
    entries.setExpenseAmounts((prev) => ({ ...prev, edited: 35 }));
    entries.setHoldingBalances((prev) => ({ ...prev, edited: 37 }));
  }

  it("keeps the edit in each group and takes every other newer value", () => {
    expect(editThenKeep(editEachGroup).entries).toMatchObject({
      accountBalances: { edited: 30, other: 21 },
      alreadyInvestedThisMonth: 22,
      cardBalances: { visa: { statementBalance: 33, totalBalance: 24 } },
      expenseAmounts: { edited: 35, other: 26 },
      holdingBalances: { edited: 37, other: 28 },
    });
  });

  it.each([
    ["edited", 32],
    ["cleared", undefined],
  ])("keeps an %s amount already invested", (_name, amount) => {
    const kept = editThenKeep((entries) => {
      entries.setAlreadyInvested(amount);
    });
    expect(kept.alreadyInvested).toBe(amount);
  });

  it("starts from the newer copy", () => {
    expect(editThenKeep(editEachGroup).startedFrom).toEqual(newer);
  });
});

describe("useReconciliationEntries — recognizing this page's own save", () => {
  const opened = makeReconciliation();
  const attempt = makeSaveReconciliationInput({ alreadyInvestedThisMonth: 41 });
  /** The attempt, stored `minutes` after the copy the page opened. */
  const storedAfter = (minutes: number) =>
    makeReconciliation({
      ...attempt,
      savedAt: new Date(opened.savedAt.getTime() + minutes * 60_000),
    });

  function renderAttempt() {
    const hook = renderHook(
      (data: typeof opened) =>
        useReconciliationEntries({
          month: "2026-05",
          savedQuery: { data, isFetching: false },
          uid: "uid-1",
        }),
      { initialProps: opened },
    );
    act(() => {
      hook.result.current.recordAttempt(attempt);
    });
    return hook;
  }

  it("recognizes a copy it tried to save", () => {
    const { rerender, result } = renderAttempt();
    rerender(storedAfter(1));
    expect(result.current.isOwnSave).toBe(true);
  });

  it("forgets what it tried to save once another copy is loaded", () => {
    const { rerender, result } = renderAttempt();
    rerender(
      makeReconciliation({
        alreadyInvestedThisMonth: 42,
        savedAt: new Date(opened.savedAt.getTime() + 60_000),
      }),
    );
    act(() => {
      result.current.loadSaved();
    });
    rerender(storedAfter(2));
    expect(result.current.isOwnSave).toBe(false);
  });
});
