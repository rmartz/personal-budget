import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  LINK_HOLD_MS,
  useHoldLinksWhileSaving,
} from "@/hooks/use-hold-links-while-saving";

const WARNING = "Still saving. Leave?";

const confirmSpy = vi.fn<(message?: string) => boolean>();
const followed = vi.fn();
const saveNow = vi.fn();
let link: HTMLAnchorElement;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("confirm", confirmSpy);
  window.history.replaceState(undefined, "", "/reconcile");
  link = document.createElement("a");
  link.href = "/ledgers";
  // Stands in for the router, which follows a click that reaches the link.
  link.addEventListener("click", (event) => {
    event.preventDefault();
    followed();
  });
  document.body.append(link);
});

afterEach(() => {
  cleanup();
  link.remove();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function renderSaving() {
  return renderHook(
    (state: { hasFailed: boolean; isSaving: boolean }) => {
      useHoldLinksWhileSaving({ ...state, saveNow, warning: WARNING });
    },
    { initialProps: { hasFailed: false, isSaving: true } },
  );
}

function waitOutTheHold() {
  act(() => {
    vi.advanceTimersByTime(LINK_HOLD_MS);
  });
}

describe("useHoldLinksWhileSaving", () => {
  it("follows a link once the save succeeds, without asking", () => {
    const { rerender } = renderSaving();
    link.click();
    expect(followed).not.toHaveBeenCalled();
    rerender({ hasFailed: false, isSaving: false });
    expect(followed).toHaveBeenCalledOnce();
    waitOutTheHold();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("saves what waits for a pause in typing at once", () => {
    renderSaving();
    expect(saveNow).not.toHaveBeenCalled();
    link.click();
    expect(saveNow).toHaveBeenCalledOnce();
  });

  it("stays when the save fails", () => {
    const { rerender } = renderSaving();
    link.click();
    rerender({ hasFailed: true, isSaving: false });
    rerender({ hasFailed: false, isSaving: false });
    expect(followed).not.toHaveBeenCalled();
  });

  it.each([
    { agrees: true, result: "follows the link", times: 1 },
    { agrees: false, result: "stays", times: 0 },
  ])(
    "asks when the save is slow, and $result when the user answers $agrees",
    ({ agrees, times }) => {
      confirmSpy.mockReturnValue(agrees);
      const { rerender } = renderSaving();
      link.click();
      waitOutTheHold();
      expect(confirmSpy).toHaveBeenCalledExactlyOnceWith(WARNING);
      rerender({ hasFailed: false, isSaving: false });
      expect(followed).toHaveBeenCalledTimes(times);
    },
  );

  it("asks once for a link clicked twice", () => {
    renderSaving();
    link.click();
    link.click();
    waitOutTheHold();
    expect(confirmSpy).toHaveBeenCalledOnce();
  });

  it("holds nothing when no save is under way", () => {
    const { rerender } = renderSaving();
    rerender({ hasFailed: false, isSaving: false });
    link.click();
    expect(followed).toHaveBeenCalledOnce();
  });
});
