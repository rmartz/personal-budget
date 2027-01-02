import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useLedgerTab } from "@/components/ledger-detail/use-ledger-tab";

const navigation = vi.hoisted(() => ({ search: "" }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/ledgers/home",
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

afterEach(cleanup);
beforeEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/ledgers/home");
});

function renderLedgerTab(search: string) {
  navigation.search = search;
  const { result } = renderHook(() => useLedgerTab());
  return {
    replaceState: vi.spyOn(window.history, "replaceState"),
    result,
  };
}

describe("useLedgerTab (#1346)", () => {
  it("reads the tab the URL names", () => {
    const { result } = renderLedgerTab("tab=bills");
    expect(result.current.tab).toBe("bills");
  });

  // The last is the tab Budgets and Goals once shared (#1446).
  it.each(["", "tab=nonsense", "tab=budgets-goals"])(
    "names none for %j",
    (search) => {
      const { result } = renderLedgerTab(search);
      expect(result.current.tab).toBeUndefined();
    },
  );

  it("puts the picked tab in the URL, keeping the rest", () => {
    const { replaceState, result } = renderLedgerTab("from=x&tab=bills");
    result.current.selectTab("budgets");
    expect(replaceState).toHaveBeenCalledExactlyOnceWith(
      null,
      "",
      "/ledgers/home?from=x&tab=budgets",
    );
  });

  it("leaves another page's URL alone", () => {
    const { replaceState, result } = renderLedgerTab("");
    window.history.pushState(null, "", "/dashboard");
    result.current.selectTab("bills");
    expect(replaceState).not.toHaveBeenCalled();
  });
});
