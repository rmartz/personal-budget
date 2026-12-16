import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useWarnBeforeUnload } from "@/hooks/use-warn-before-unload";

afterEach(cleanup);

// Fires `beforeunload` and says whether a listener asked for the prompt.
function leavingIsWarned(): boolean {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

describe("useWarnBeforeUnload", () => {
  it("asks for the prompt while told to warn", () => {
    renderHook(() => {
      useWarnBeforeUnload(true);
    });
    expect(leavingIsWarned()).toBe(true);
  });

  it("doesn't ask when not told to warn", () => {
    renderHook(() => {
      useWarnBeforeUnload(false);
    });
    expect(leavingIsWarned()).toBe(false);
  });

  it("stops asking once there is nothing to warn about", () => {
    const { rerender } = renderHook(
      ({ warn }: { warn: boolean }) => {
        useWarnBeforeUnload(warn);
      },
      { initialProps: { warn: true } },
    );
    rerender({ warn: false });
    expect(leavingIsWarned()).toBe(false);
  });

  it("stops asking once the page is gone", () => {
    const { unmount } = renderHook(() => {
      useWarnBeforeUnload(true);
    });
    unmount();
    expect(leavingIsWarned()).toBe(false);
  });
});
