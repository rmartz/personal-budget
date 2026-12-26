import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useSwipeOpenRow } from "@/components/swipe-reveal/SwipeReveal/use-swipe-open-row";

afterEach(cleanup);

function openRows(row: ReturnType<typeof useSwipeOpenRow>) {
  return ["a", "b"].filter((id) => row(id).open);
}

describe("useSwipeOpenRow", () => {
  it("opens one row at a time", () => {
    const { result } = renderHook(() => useSwipeOpenRow());
    act(() => {
      result.current("a").onOpenChange(true);
    });
    act(() => {
      result.current("b").onOpenChange(true);
    });
    expect(openRows(result.current)).toEqual(["b"]);
  });

  it("leaves the open row open when another row closes", () => {
    const { result } = renderHook(() => useSwipeOpenRow());
    act(() => {
      result.current("a").onOpenChange(true);
    });
    act(() => {
      result.current("b").onOpenChange(false);
    });
    expect(openRows(result.current)).toEqual(["a"]);
  });

  it("closes the open row", () => {
    const { result } = renderHook(() => useSwipeOpenRow());
    act(() => {
      result.current("a").onOpenChange(true);
    });
    act(() => {
      result.current("a").onOpenChange(false);
    });
    expect(openRows(result.current)).toEqual([]);
  });
});
