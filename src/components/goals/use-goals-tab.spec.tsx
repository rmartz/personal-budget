import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useGoalsTab } from "@/components/goals/use-goals-tab";

const navigation = vi.hoisted(() => ({
  search: "",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/goals",
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

afterEach(cleanup);
beforeEach(() => {
  navigation.search = "";
  vi.restoreAllMocks();
});

function renderGoalsTab(search: string) {
  navigation.search = search;
  const replaceState = vi.spyOn(window.history, "replaceState");
  const { result } = renderHook(() => useGoalsTab());
  return { result, replaceState };
}

describe("useGoalsTab", () => {
  it("reads the tab the URL names", () => {
    const { result } = renderGoalsTab("tab=completed");
    expect(result.current.tab).toBe("completed");
  });

  it("is Open Goals without a tab in the URL", () => {
    const { result } = renderGoalsTab("ledger=ledger-1");
    expect(result.current.tab).toBe("open");
  });

  it("puts the picked tab in the URL, keeping the ledger", () => {
    const { result, replaceState } = renderGoalsTab("ledger=ledger-1");
    result.current.selectTab("completed");
    expect(replaceState).toHaveBeenCalledWith(
      null,
      "",
      "/goals?ledger=ledger-1&tab=completed",
    );
  });

  it("leaves the plain URL for Open Goals", () => {
    const { result, replaceState } = renderGoalsTab("tab=completed");
    result.current.selectTab("open");
    expect(replaceState).toHaveBeenCalledWith(null, "", "/goals");
  });

  it("adds no history entry for a tab", () => {
    const pushState = vi.spyOn(window.history, "pushState");
    const { result } = renderGoalsTab("");
    result.current.selectTab("completed");
    expect(pushState).not.toHaveBeenCalled();
  });
});
