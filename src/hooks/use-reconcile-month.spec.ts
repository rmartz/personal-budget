import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { reconcileHref } from "@/components/reconcile/reconcile-href";
import { useReconcileMonth } from "@/hooks/use-reconcile-month";

const nav = vi.hoisted(() => ({ search: "" }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.search),
}));

beforeEach(() => {
  nav.search = "";
  vi.useFakeTimers({ now: new Date(2026, 11, 18) });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useReconcileMonth", () => {
  it.each([
    ["a past month", "2026-03", "2026-03"],
    ["the furthest month ahead", "2027-01", "2027-01"],
    ["the current month instead of one too far ahead", "2027-02", "2026-12"],
    ["the current month instead of one that isn't real", "2026-13", "2026-12"],
  ])("opens %s", (_name, param, expected) => {
    nav.search = `month=${param}`;
    const { result } = renderHook(useReconcileMonth);
    expect(result.current.month).toBe(expected);
  });

  it("opens the current month without one in the URL", () => {
    const { result } = renderHook(useReconcileMonth);
    expect(result.current.month).toBe("2026-12");
  });

  it("keeps the month it was opened in when the next one starts", () => {
    const { rerender, result } = renderHook(useReconcileMonth);
    vi.setSystemTime(new Date(2027, 0, 1));
    rerender();
    expect(result.current.month).toBe("2026-12");
  });

  it("puts a chosen month in the URL", () => {
    const replaceState = vi.spyOn(window.history, "replaceState");
    const { result } = renderHook(useReconcileMonth);
    result.current.setMonth("2026-10");
    expect(replaceState).toHaveBeenCalledExactlyOnceWith(
      null,
      "",
      reconcileHref("2026-10"),
    );
  });
});
