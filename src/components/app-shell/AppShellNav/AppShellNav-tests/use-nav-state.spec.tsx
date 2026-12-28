import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { NavStateInput } from "@/components/app-shell/AppShellNav/nav-links";
import {
  ANNUITIES_WAIT_MS,
  useNavState,
} from "@/components/app-shell/AppShellNav/use-nav-state";

type HookInput = Omit<NavStateInput, "annuitiesWaitOver">;

/** Everything loaded, no annuities: each test changes one thing. */
const LOADED: HookInput = {
  annuitiesLoading: false,
  authLoading: false,
  hasAnnuities: false,
};

interface HookProps {
  input: HookInput;
  uid: string;
}

function renderNavState(initial: HookProps) {
  return renderHook(({ input, uid }: HookProps) => useNavState(uid, input), {
    initialProps: initial,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useNavState — the wait for the annuities", () => {
  it("holds the nav while the annuities load", () => {
    const { result } = renderNavState({
      input: { ...LOADED, annuitiesLoading: true },
      uid: "user-1",
    });
    expect(result.current.kind).toBe("loading");
  });

  it("shows the links once the wait is over", () => {
    const { result } = renderNavState({
      input: { ...LOADED, annuitiesLoading: true },
      uid: "user-1",
    });
    act(() => {
      vi.advanceTimersByTime(ANNUITIES_WAIT_MS);
    });
    expect(result.current.kind).toBe("ready");
  });

  it("starts the wait when the annuities start loading, not at mount", () => {
    const { result, rerender } = renderNavState({
      input: { ...LOADED, authLoading: true },
      uid: "",
    });
    act(() => {
      vi.advanceTimersByTime(ANNUITIES_WAIT_MS);
    });
    rerender({ input: { ...LOADED, annuitiesLoading: true }, uid: "user-1" });
    expect(result.current.kind).toBe("loading");
  });

  it("gives a new user a full wait when the user changes mid-wait", () => {
    const { result, rerender } = renderNavState({
      input: { ...LOADED, annuitiesLoading: true },
      uid: "user-1",
    });
    act(() => {
      vi.advanceTimersByTime(ANNUITIES_WAIT_MS - 500);
    });
    rerender({ input: { ...LOADED, annuitiesLoading: true }, uid: "user-2" });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(result.current.kind).toBe("loading");
  });

  it("waits again after the user signs out and back in", () => {
    const { result, rerender } = renderNavState({
      input: { ...LOADED, annuitiesLoading: true },
      uid: "user-1",
    });
    act(() => {
      vi.advanceTimersByTime(ANNUITIES_WAIT_MS);
    });
    rerender({ input: LOADED, uid: "" });
    rerender({ input: { ...LOADED, annuitiesLoading: true }, uid: "user-1" });
    expect(result.current.kind).toBe("loading");
  });
});

describe("useNavState — once the links have shown", () => {
  it("keeps them while the annuities load again", () => {
    const { result, rerender } = renderNavState({
      input: LOADED,
      uid: "user-1",
    });
    rerender({
      input: { ...LOADED, annuitiesLoading: true },
      uid: "user-1",
    });
    expect(result.current).toEqual({ hasAnnuities: false, kind: "ready" });
  });

  it("holds them again for a different user", () => {
    const { result, rerender } = renderNavState({
      input: LOADED,
      uid: "user-1",
    });
    rerender({
      input: { ...LOADED, annuitiesLoading: true },
      uid: "user-2",
    });
    expect(result.current.kind).toBe("loading");
  });
});
