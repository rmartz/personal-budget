import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { showSaveFailureToast } from "@/components/reconcile/save-failure-toast";
import { SAVE_FAILURE_TOAST_COPY } from "@/components/reconcile/save-failure-toast.copy";
import {
  BILL_AMOUNT_SAVE_DELAY_MS,
  useBillAmountEdits,
} from "@/hooks/use-bill-amount-edits";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { updatePaymentAmount } from "@/services/payment-amount";

vi.mock("@/components/reconcile/save-failure-toast", () => ({
  dismissSaveFailureToast: vi.fn(),
  showSaveFailureToast: vi.fn(),
}));
vi.mock("@/services/payment-amount", () => ({
  updatePaymentAmount: vi.fn(),
}));

const electric = makeBillPayment({
  amount: 120,
  date: "2027-01-20",
  estimated: true,
  id: "electric_2027-01-20",
});
const { id } = electric;

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(updatePaymentAmount).mockResolvedValue(true);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.useRealTimers();
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** Lets what is under way finish, without reaching the next pause. */
const settle = () => wait(10);
const pause = () => wait(BILL_AMOUNT_SAVE_DELAY_MS);
const sentAmounts = () =>
  vi.mocked(updatePaymentAmount).mock.calls.map(([, , , amount]) => amount);

/** The next save stays under way until it is resolved or rejected. */
function holdNextSave() {
  const saving = Promise.withResolvers<boolean>();
  vi.mocked(updatePaymentAmount).mockReturnValueOnce(saving.promise);
  return saving;
}

function renderEdits() {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const { rerender, result, unmount } = renderHook(
    ({ month }) => useBillAmountEdits("uid-1", month),
    {
      initialProps: { month: "2027-01" },
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(QueryClientProvider, { client }, children),
    },
  );
  return {
    blur: () => {
      act(() => {
        result.current.leave(id);
      });
    },
    invalidate,
    rerender,
    retry: () => {
      act(() => {
        result.current.retry(id);
      });
    },
    shown: () => result.current.amounts,
    state: () => result.current.saves[id]?.state,
    type: (amount: number | undefined) => {
      act(() => {
        result.current.setAmount(electric, amount);
      });
    },
    unmount,
  };
}

describe("useBillAmountEdits — when it saves", () => {
  it("saves an amount in its Ledger once typing pauses", async () => {
    const { state, type } = renderEdits();
    type(13);
    await wait(BILL_AMOUNT_SAVE_DELAY_MS - 1);
    type(131.5);
    await wait(BILL_AMOUNT_SAVE_DELAY_MS - 1);
    expect(state()).toBe("pending");
    expect(updatePaymentAmount).not.toHaveBeenCalled();
    await wait(1);
    expect(updatePaymentAmount).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "home",
      id,
      131.5,
    );
  });

  it("saves at once on blur, and not again after the pause", async () => {
    const { blur, type } = renderEdits();
    type(131.5);
    blur();
    expect(sentAmounts()).toEqual([131.5]);
    await pause();
    expect(sentAmounts()).toEqual([131.5]);
  });

  it("doesn't save again on blur what a pause saved", async () => {
    const { blur, type } = renderEdits();
    type(131.5);
    await pause();
    type(132);
    type(131.5);
    blur();
    await pause();
    expect(sentAmounts()).toEqual([131.5]);
  });

  it("saves an amount typed at the estimate", () => {
    const { blur, type } = renderEdits();
    type(120);
    blur();
    expect(sentAmounts()).toEqual([120]);
  });

  it.each([
    ["a blank amount", undefined],
    ["$0", 0],
  ])("never saves %s, and drops it on blur", async (_name, amount) => {
    const { blur, shown, type } = renderEdits();
    type(amount);
    await pause();
    expect(shown()).toEqual({ [id]: amount });
    blur();
    expect(shown()).toEqual({});
    expect(updatePaymentAmount).not.toHaveBeenCalled();
  });

  it("saves an amount still being typed when its month is left", () => {
    const { rerender, type } = renderEdits();
    type(131.5);
    rerender({ month: "2027-02" });
    expect(sentAmounts()).toEqual([131.5]);
  });

  it("saves the last amount typed when the page is left mid-save", async () => {
    const first = holdNextSave();
    const { type, unmount } = renderEdits();
    type(131.5);
    await pause();
    type(140);
    unmount();
    expect(sentAmounts()).toEqual([131.5]);
    first.resolve(true);
    await settle();
    expect(sentAmounts()).toEqual([131.5, 140]);
  });
});

describe("useBillAmountEdits — typing while it saves", () => {
  it("saves only the latest amount once the first is stored", async () => {
    const first = holdNextSave();
    const { blur, shown, type } = renderEdits();
    type(131.5);
    await pause();
    type(14);
    await pause();
    type(140);
    blur();
    expect(sentAmounts()).toEqual([131.5]);
    first.resolve(true);
    await settle();
    expect(sentAmounts()).toEqual([131.5, 140]);
    expect(shown()).toEqual({});
  });

  it("waits for the pause when typing is still going on", async () => {
    const first = holdNextSave();
    const { shown, type } = renderEdits();
    type(131.5);
    await pause();
    type(14);
    first.resolve(true);
    await settle();
    expect(sentAmounts()).toEqual([131.5]);
    expect(shown()).toEqual({ [id]: 14 });
    await pause();
    expect(sentAmounts()).toEqual([131.5, 14]);
  });

  it("saves a newer amount after a save that failed", async () => {
    const first = holdNextSave();
    const { blur, type } = renderEdits();
    type(131.5);
    await pause();
    type(140);
    blur();
    first.reject(new Error("offline"));
    await settle();
    expect(sentAmounts()).toEqual([131.5, 140]);
    expect(showSaveFailureToast).not.toHaveBeenCalled();
  });

  it("shows that a save failed though its input was cleared", async () => {
    const first = holdNextSave();
    const { blur, shown, state, type } = renderEdits();
    type(131.5);
    await pause();
    type(undefined);
    first.reject(new Error("offline"));
    await settle();
    expect(state()).toBe("failed");
    expect(showSaveFailureToast).toHaveBeenCalledOnce();
    expect(shown()).toEqual({ [id]: undefined });
    blur();
    expect(shown()).toEqual({ [id]: 131.5 });
  });

  it("puts back the amount being saved when a cleared input is left", async () => {
    const first = holdNextSave();
    const { blur, shown, type } = renderEdits();
    type(131.5);
    await pause();
    type(undefined);
    blur();
    expect(shown()).toEqual({ [id]: 131.5 });
    first.resolve(true);
    await settle();
    expect(shown()).toEqual({});
  });
});

describe("useBillAmountEdits — once saved", () => {
  it("reads the figures only once focus has left the input", async () => {
    const { blur, invalidate, shown, state, type } = renderEdits();
    type(131.5);
    await pause();
    expect(state()).toBe("saved");
    expect(invalidate).not.toHaveBeenCalled();
    blur();
    await settle();
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["ledger-figures", "uid-1"],
    });
    expect(shown()).toEqual({});
  });

  it("keeps an amount typed while the figures are read", async () => {
    const reading = Promise.withResolvers<undefined>();
    const { blur, invalidate, shown, type } = renderEdits();
    invalidate.mockReturnValue(reading.promise);
    type(131.5);
    blur();
    await settle();
    type(140);
    reading.resolve(undefined);
    await settle();
    expect(shown()).toEqual({ [id]: 140 });
  });

  it("drops the edit of a payment that has gone", async () => {
    vi.mocked(updatePaymentAmount).mockResolvedValueOnce(false);
    const { blur, shown, type } = renderEdits();
    type(131.5);
    blur();
    await settle();
    expect(shown()).toEqual({});
  });
});

describe("useBillAmountEdits — a save that fails", () => {
  beforeEach(() => {
    vi.mocked(updatePaymentAmount).mockRejectedValueOnce(new Error("offline"));
  });

  it("keeps the amount, and saves it on a retry", async () => {
    const { blur, retry, shown, state, type } = renderEdits();
    type(131.5);
    blur();
    await settle();
    expect(state()).toBe("failed");
    expect(shown()).toEqual({ [id]: 131.5 });
    retry();
    await settle();
    expect(sentAmounts()).toEqual([131.5, 131.5]);
    expect(shown()).toEqual({});
  });

  it("says so in a toast, with a retry that needs no row", async () => {
    const { blur, shown, type } = renderEdits();
    type(131.5);
    blur();
    await settle();
    expect(showSaveFailureToast).toHaveBeenCalledExactlyOnceWith(
      SAVE_FAILURE_TOAST_COPY.billPaymentFailed({
        day: "Jan 20",
        name: electric.name,
      }),
      expect.any(Function),
    );
    act(() => {
      vi.mocked(showSaveFailureToast).mock.lastCall?.[1]();
    });
    await settle();
    expect(shown()).toEqual({});
  });

  it("isn't sent again as the page is left", async () => {
    const { blur, type, unmount } = renderEdits();
    type(131.5);
    blur();
    await settle();
    unmount();
    expect(updatePaymentAmount).toHaveBeenCalledOnce();
  });
});
