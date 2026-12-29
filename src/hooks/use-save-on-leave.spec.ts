import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useSaveOnLeave } from "@/hooks/use-save-on-leave";

afterEach(cleanup);

describe("useSaveOnLeave", () => {
  it("saves with the latest callback when unmounted", () => {
    const first = vi.fn();
    const latest = vi.fn();
    const { rerender, unmount } = renderHook(
      ({ save }) => {
        useSaveOnLeave(save);
      },
      { initialProps: { save: first } },
    );
    rerender({ save: latest });
    expect(latest).not.toHaveBeenCalled();
    unmount();
    expect(latest).toHaveBeenCalledOnce();
    expect(first).not.toHaveBeenCalled();
  });

  it("saves when the page is left", () => {
    const save = vi.fn();
    renderHook(() => {
      useSaveOnLeave(save);
    });
    window.dispatchEvent(new Event("pagehide"));
    expect(save).toHaveBeenCalledOnce();
  });
});
