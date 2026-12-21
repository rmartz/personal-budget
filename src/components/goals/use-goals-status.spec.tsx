import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useGoalsStatus } from "@/components/goals/use-goals-status";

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

function renderGoalsStatus(search: string) {
  navigation.search = search;
  const replaceState = vi.spyOn(window.history, "replaceState");
  const { result } = renderHook(() => useGoalsStatus());
  return { result, replaceState };
}

describe("useGoalsStatus", () => {
  it("reads the tab the URL names", () => {
    const { result } = renderGoalsStatus("status=closed");
    expect(result.current.status).toBe("closed");
  });

  it("is Open Goals without a tab in the URL", () => {
    const { result } = renderGoalsStatus("ledger=ledger-1");
    expect(result.current.status).toBe("open");
  });

  it("puts the picked tab in the URL, keeping the ledger", () => {
    const { result, replaceState } = renderGoalsStatus("ledger=ledger-1");
    result.current.selectStatus("closed");
    expect(replaceState).toHaveBeenCalledWith(
      null,
      "",
      "/goals?ledger=ledger-1&status=closed",
    );
  });

  it("leaves the plain URL for Open Goals", () => {
    const { result, replaceState } = renderGoalsStatus("status=closed");
    result.current.selectStatus("open");
    expect(replaceState).toHaveBeenCalledWith(null, "", "/goals");
  });

  it("adds no history entry for a tab", () => {
    const pushState = vi.spyOn(window.history, "pushState");
    const { result } = renderGoalsStatus("");
    result.current.selectStatus("closed");
    expect(pushState).not.toHaveBeenCalled();
  });
});
