import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  draftValues,
  saveStatus,
} from "@/lib/reconciliation/input-draft-status";
import {
  InputDraftStore,
  SAVE_DEBOUNCE_MS,
  type SendPatch,
} from "@/lib/reconciliation/input-draft-store";

const MONTH = "2026-12";
const CHECKING = "accountBalances/checking";
const storedAt = new Date("2026-12-12T09:00:00.000Z");

/** A send whose responses the test settles one by one. */
function controlledSend() {
  const calls: {
    resolve: (at: Date) => void;
    reject: (error: Error) => void;
  }[] = [];
  const send = vi.fn<SendPatch>(
    () =>
      new Promise<Date>((resolve, reject) => {
        calls.push({ reject, resolve });
      }),
  );
  return { calls, send };
}

// Lets settled sends finish; timers are fake, so no debounce fires meanwhile.
async function flushPromises() {
  await vi.advanceTimersByTimeAsync(0);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("InputDraftStore — sending", () => {
  it("sends an edit once typing pauses", () => {
    const send = vi.fn<SendPatch>().mockResolvedValue(storedAt);
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 1500);
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    expect(send).toHaveBeenCalledExactlyOnceWith(
      MONTH,
      { accountBalances: { checking: 1500 } },
      { keepalive: false },
    );
  });

  it("sends only the latest edit of a field", () => {
    const send = vi.fn<SendPatch>().mockResolvedValue(storedAt);
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 15);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(MONTH);
    expect(send.mock.lastCall?.[1]).toEqual({
      accountBalances: { checking: 1500 },
    });
  });

  it("sends nothing when no edit is waiting", () => {
    const send = vi.fn<SendPatch>();
    new InputDraftStore(send).flush();
    expect(send).not.toHaveBeenCalled();
  });

  it("sends each month's edits to that month", () => {
    const send = vi.fn<SendPatch>().mockResolvedValue(storedAt);
    const store = new InputDraftStore(send);
    store.edit("2026-11", CHECKING, 1);
    store.edit(MONTH, CHECKING, 2);
    store.flush();
    expect(send.mock.calls.map(([month]) => month)).toEqual(["2026-11", MONTH]);
  });

  it("doesn't send an edit already being sent again", () => {
    const { send } = controlledSend();
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(MONTH);
    store.flush(MONTH);
    expect(send).toHaveBeenCalledOnce();
  });
});

describe("InputDraftStore — responses", () => {
  it("keeps showing an edit stored but not yet seen", async () => {
    const send = vi.fn<SendPatch>().mockResolvedValue(storedAt);
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(MONTH);
    await flushPromises();
    expect(draftValues(store.getSnapshot(), MONTH)).toEqual({
      [CHECKING]: 1500,
    });
  });

  it("drops an edit once the stored inputs show it", async () => {
    const send = vi.fn<SendPatch>().mockResolvedValue(storedAt);
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(MONTH);
    await flushPromises();
    store.settle(MONTH, storedAt);
    expect(draftValues(store.getSnapshot(), MONTH)).toEqual({});
  });

  it("keeps an edit the stored inputs predate", async () => {
    const send = vi.fn<SendPatch>().mockResolvedValue(storedAt);
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(MONTH);
    await flushPromises();
    store.settle(MONTH, new Date(storedAt.getTime() - 1));
    expect(draftValues(store.getSnapshot(), MONTH)).toEqual({
      [CHECKING]: 1500,
    });
  });

  it("keeps an edit made while an older one was being sent", async () => {
    const { calls, send } = controlledSend();
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 15);
    store.flush(MONTH);
    store.edit(MONTH, CHECKING, 1500);
    calls[0]?.resolve(storedAt);
    await flushPromises();
    store.settle(MONTH, storedAt);
    expect(draftValues(store.getSnapshot(), MONTH)).toEqual({
      [CHECKING]: 1500,
    });
  });

  it("holds an edit back while the month's last one is being sent", () => {
    const { send } = controlledSend();
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 15);
    store.flush(MONTH);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(MONTH);
    expect(send).toHaveBeenCalledOnce();
  });

  it("sends a held-back edit once the last one returns", async () => {
    const { calls, send } = controlledSend();
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 15);
    store.flush(MONTH);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(MONTH);
    calls[0]?.resolve(storedAt);
    await flushPromises();
    expect(send).toHaveBeenLastCalledWith(
      MONTH,
      { accountBalances: { checking: 1500 } },
      { keepalive: false },
    );
  });

  it("sends a page-leaving edit without waiting", () => {
    const { send } = controlledSend();
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 15);
    store.flush(MONTH);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(undefined, { keepalive: true });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("ignores a failure of an edit made again since", async () => {
    const { calls, send } = controlledSend();
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 15);
    store.flush(MONTH);
    store.edit(MONTH, CHECKING, 1500);
    calls[0]?.reject(new Error("offline"));
    await flushPromises();
    expect(saveStatus(store.getSnapshot(), MONTH)).toBe("saving");
  });
});

describe("InputDraftStore — failures", () => {
  it("marks an edit that couldn't be stored", async () => {
    const send = vi.fn<SendPatch>().mockRejectedValue(new Error("offline"));
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(MONTH);
    await flushPromises();
    expect(saveStatus(store.getSnapshot(), MONTH)).toBe("failed");
  });

  it("sends a failed edit again on retry", async () => {
    const send = vi
      .fn<SendPatch>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(storedAt);
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(MONTH);
    await flushPromises();
    store.retry();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("retries a failed edit of a month no longer shown", async () => {
    const send = vi
      .fn<SendPatch>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(storedAt);
    const store = new InputDraftStore(send);
    store.edit("2026-11", CHECKING, 1500);
    store.flush();
    await flushPromises();
    store.retry();
    expect(send).toHaveBeenLastCalledWith(
      "2026-11",
      { accountBalances: { checking: 1500 } },
      { keepalive: false },
    );
  });

  it("sends a failed edit again as the page goes away", async () => {
    const send = vi
      .fn<SendPatch>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(storedAt);
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(MONTH);
    await flushPromises();
    store.flush(undefined, { keepalive: true });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("asks for a request that outlives the page when flushed so", () => {
    const send = vi.fn<SendPatch>().mockResolvedValue(storedAt);
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(undefined, { keepalive: true });
    expect(send.mock.lastCall?.[2]).toEqual({ keepalive: true });
  });
});

describe("saveStatus", () => {
  it("is idle before anything is edited", () => {
    const store = new InputDraftStore(vi.fn<SendPatch>());
    expect(saveStatus(store.getSnapshot(), MONTH)).toBe("idle");
  });

  it("is saving while an edit waits", () => {
    const store = new InputDraftStore(vi.fn<SendPatch>());
    store.edit(MONTH, CHECKING, 1500);
    expect(saveStatus(store.getSnapshot(), MONTH)).toBe("saving");
  });

  it("is saved once an edit is stored, after the stored inputs show it", async () => {
    const send = vi.fn<SendPatch>().mockResolvedValue(storedAt);
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(MONTH);
    await flushPromises();
    store.settle(MONTH, storedAt);
    expect(saveStatus(store.getSnapshot(), MONTH)).toBe("saved");
  });

  it("is failed while another month's edit couldn't be stored", async () => {
    const send = vi.fn<SendPatch>().mockRejectedValue(new Error("offline"));
    const store = new InputDraftStore(send);
    store.edit("2026-11", CHECKING, 1500);
    store.flush();
    await flushPromises();
    expect(saveStatus(store.getSnapshot(), MONTH)).toBe("failed");
  });

  it("is idle for a month with nothing saved here", async () => {
    const send = vi.fn<SendPatch>().mockResolvedValue(storedAt);
    const store = new InputDraftStore(send);
    store.edit(MONTH, CHECKING, 1500);
    store.flush(MONTH);
    await flushPromises();
    expect(saveStatus(store.getSnapshot(), "2026-11")).toBe("idle");
  });
});
