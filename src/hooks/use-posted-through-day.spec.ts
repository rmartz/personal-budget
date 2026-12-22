import { act, cleanup, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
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

  it("runs one timer however many callers there are", () => {
    vi.useFakeTimers({ now: LATE_EVENING });
    renderHook(() => usePostedThroughDay());
    renderHook(() => usePostedThroughDay());
    expect(vi.getTimerCount()).toBe(1);
  });

  it("stops its timer once the last caller unmounts", () => {
    vi.useFakeTimers({ now: LATE_EVENING });
    const first = renderHook(() => usePostedThroughDay());
    const second = renderHook(() => usePostedThroughDay());
    first.unmount();
    second.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("starts watching again for a caller that mounts after the rest left", () => {
    vi.useFakeTimers({ now: LATE_EVENING });
    renderHook(() => usePostedThroughDay()).unmount();
    const { result } = renderHook(() => usePostedThroughDay());
    act(() => {
      vi.advanceTimersByTime(2 * 60 * 1000);
    });
    expect(result.current).toBe("2027-01-01");
  });

  it("runs one timer under StrictMode's double subscribe", () => {
    vi.useFakeTimers({ now: LATE_EVENING });
    renderHook(() => usePostedThroughDay(), { wrapper: StrictMode });
    expect(vi.getTimerCount()).toBe(1);
  });
});
