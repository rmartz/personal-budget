import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useOpeningFreeMoney } from "@/hooks/use-opening-free-money";
import { makeDeposit } from "@/lib/goal-ledger-funding-tests/fixtures";

afterEach(cleanup);

const input = {
  available: 250,
  posted: [makeDeposit("2026-12-01", 250)],
  records: [],
};
const OPENED = new Date("2026-12-10T12:00:00.000Z");

describe("useOpeningFreeMoney", () => {
  it("is the ledger's free money when the dialog opened", () => {
    const { result } = renderHook(() => useOpeningFreeMoney(OPENED, input));
    expect(result.current).toBe(250);
  });

  it("is undefined while the dialog is closed", () => {
    const { result } = renderHook(() => useOpeningFreeMoney(undefined, input));
    expect(result.current).toBeUndefined();
  });

  it("is undefined while the ledger isn't read whole", () => {
    const { result } = renderHook(() =>
      useOpeningFreeMoney(OPENED, { ...input, available: undefined }),
    );
    expect(result.current).toBeUndefined();
  });
});
