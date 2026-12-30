import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InputDraftStore } from "@/lib/reconciliation/input-draft-store";
import {
  CHECKING,
  controlledSend,
  flushPromises,
  MONTH,
} from "@/lib/reconciliation/input-draft-store-tests/fixtures";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 5, 23, 59) });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("InputDraftStore — the day an edit was made (#1352)", () => {
  it("leaves the day out of a balance sent on the day it was typed", () => {
    const { send } = controlledSend();
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 5000);
    store.flush(MONTH);
    expect(send.mock.lastCall?.[1]).toEqual({
      accountBalances: { checking: 5000 },
    });
  });

  it("sends the day a balance was typed when it is retried on a later one", async () => {
    const { calls, send } = controlledSend();
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 5000);
    store.flush(MONTH);
    calls[0]?.reject(new Error("offline"));
    await flushPromises();
    vi.setSystemTime(new Date(2026, 11, 6, 9));
    store.retry(MONTH);
    expect(send.mock.lastCall?.[1]).toEqual({
      accountBalances: { checking: 5000 },
      valuesDate: "2026-12-05",
    });
  });
});
