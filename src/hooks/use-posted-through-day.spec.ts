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
});
