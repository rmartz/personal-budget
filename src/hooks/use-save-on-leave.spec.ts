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
        useSaveOnLeave(save, "2027-01");
      },
      { initialProps: { save: first } },
    );
    rerender({ save: latest });
    expect(latest).not.toHaveBeenCalled();
    unmount();
    expect(latest).toHaveBeenCalledOnce();
    expect(first).not.toHaveBeenCalled();
  });

  it("saves when what is shown changes", () => {
    const save = vi.fn();
    const { rerender } = renderHook(
      ({ shown }) => {
        useSaveOnLeave(save, shown);
      },
      { initialProps: { shown: "2027-01" } },
    );
    rerender({ shown: "2027-01" });
    expect(save).not.toHaveBeenCalled();
    rerender({ shown: "2027-02" });
    expect(save).toHaveBeenCalledOnce();
  });

  it("saves when the page is left", () => {
    const save = vi.fn();
    renderHook(() => {
      useSaveOnLeave(save, "2027-01");
    });
    window.dispatchEvent(new Event("pagehide"));
    expect(save).toHaveBeenCalledOnce();
  });
});
