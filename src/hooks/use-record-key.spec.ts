import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useRecordKey } from "@/hooks/use-record-key";

afterEach(cleanup);

describe("useRecordKey", () => {
  it("keeps its key across renders", () => {
    const { result, rerender } = renderHook(() => useRecordKey());
    const first = result.current.key;
    rerender();
    expect(result.current.key).toBe(first);
  });

  it("makes a new key when renewed", () => {
    const { result } = renderHook(() => useRecordKey());
    const first = result.current.key;
    act(() => {
      result.current.renew();
    });
    expect(result.current.key).not.toBe(first);
  });
});
