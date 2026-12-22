import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { usePostedThroughDay } from "@/hooks/use-posted-through-day";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// Local times: the hook cuts at the browser's own today.
const LATE_EVENING = new Date(2026, 11, 31, 23, 58);

describe("usePostedThroughDay", () => {
  it("is the browser's local today", () => {
    vi.useFakeTimers({ now: LATE_EVENING });
    const { result } = renderHook(() => usePostedThroughDay());
    expect(result.current).toBe("2026-12-31");
  });

  it("stays on today until local midnight", () => {
    vi.useFakeTimers({ now: LATE_EVENING });
    const { result } = renderHook(() => usePostedThroughDay());
    act(() => {
      vi.advanceTimersByTime(60 * 1000);
    });
    expect(result.current).toBe("2026-12-31");
  });

  it("moves on to the new day at local midnight", () => {
    vi.useFakeTimers({ now: LATE_EVENING });
    const { result } = renderHook(() => usePostedThroughDay());
    act(() => {
      vi.advanceTimersByTime(2 * 60 * 1000);
    });
    expect(result.current).toBe("2027-01-01");
  });

  it("moves on again at the next midnight", () => {
    vi.useFakeTimers({ now: LATE_EVENING });
    const { result } = renderHook(() => usePostedThroughDay());
    act(() => {
      vi.advanceTimersByTime(2 * 60 * 1000);
    });
    act(() => {
      vi.advanceTimersByTime(24 * 60 * 60 * 1000);
    });
    expect(result.current).toBe("2027-01-02");
  });

  it("moves on when the page is focused after sleeping past midnight", () => {
    vi.useFakeTimers({ now: LATE_EVENING });
    const { result } = renderHook(() => usePostedThroughDay());
    // Asleep: the clock moves on, but no timer fires.
    vi.setSystemTime(new Date(2027, 0, 1, 9, 0));
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(result.current).toBe("2027-01-01");
  });

  it("moves every caller on together", () => {
    vi.useFakeTimers({ now: LATE_EVENING });
    const first = renderHook(() => usePostedThroughDay());
    const second = renderHook(() => usePostedThroughDay());
    act(() => {
      vi.advanceTimersByTime(2 * 60 * 1000);
    });
    expect([first.result.current, second.result.current]).toEqual([
      "2027-01-01",
      "2027-01-01",
    ]);
  });

  it("keeps watching after one of its callers unmounts", () => {
    vi.useFakeTimers({ now: LATE_EVENING });
    const first = renderHook(() => usePostedThroughDay());
    const second = renderHook(() => usePostedThroughDay());
    first.unmount();
    act(() => {
      vi.advanceTimersByTime(2 * 60 * 1000);
    });
    expect(second.result.current).toBe("2027-01-01");
  });
});
