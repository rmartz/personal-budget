import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { showSaveFailureToast } from "@/components/reconcile/save-failure-toast";
import { SAVE_FAILURE_TOAST_COPY } from "@/components/reconcile/save-failure-toast.copy";
import { useBillAmountEdits } from "@/hooks/use-bill-amount-edits";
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

beforeEach(() => {
  vi.mocked(updatePaymentAmount).mockResolvedValue(true);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function renderEdits() {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  const { rerender, result, unmount } = renderHook(
    ({ month }) => useBillAmountEdits("uid-1", month),
    { initialProps: { month: "2027-01" }, wrapper },
  );
  const edit = (amount: number | undefined) => {
    act(() => {
      result.current.setAmount(electric, amount);
    });
  };
  const save = () => act(() => result.current.save(electric.id));
  // Begins a save without waiting for it: `act` calls can't overlap.
  const startSave = () => {
    let saving = Promise.resolve();
    act(() => {
      saving = result.current.save(electric.id);
    });
    return saving;
  };
  return {
    client,
    edit,
    invalidate,
    rerender,
    result,
    save,
    startSave,
    unmount,
    wrapper,
  };
}

describe("useBillAmountEdits", () => {
  it("shows an edit at once, unsaved", () => {
    const { edit, result } = renderEdits();
    edit(131.5);
    expect(result.current.amounts).toEqual({ [electric.id]: 131.5 });
    expect(result.current.saves[electric.id]?.state).toBe("pending");
    expect(updatePaymentAmount).not.toHaveBeenCalled();
  });

  it("saves the payment in its Ledger, changing only its amount", async () => {
    const { edit, save } = renderEdits();
    edit(131.5);
    await save();
    expect(updatePaymentAmount).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "home",
      electric.id,
      131.5,
    );
  });

  it("drops the edit once the figures have been read again", async () => {
    const { edit, invalidate, result, save } = renderEdits();
    edit(131.5);
    await save();
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["ledger-figures", "uid-1"],
    });
    expect(result.current.amounts).toEqual({});
  });

  it.each([
    ["a blank amount", undefined],
    ["$0", 0],
  ])("drops %s without saving", async (_name, amount) => {
    const { edit, result, save } = renderEdits();
    edit(amount);
    await save();
    expect(updatePaymentAmount).not.toHaveBeenCalled();
    expect(result.current.amounts).toEqual({});
  });

  it("saves an amount typed at the estimate", async () => {
    const { edit, save } = renderEdits();
    edit(120);
    await save();
    expect(updatePaymentAmount).toHaveBeenCalledOnce();
  });

  it("keeps an edit that failed to save, and saves it on a retry", async () => {
    vi.mocked(updatePaymentAmount).mockRejectedValueOnce(new Error("offline"));
    const { edit, result, save } = renderEdits();
    edit(131.5);
    await save();
    expect(result.current.saves[electric.id]?.state).toBe("failed");
    expect(result.current.amounts).toEqual({ [electric.id]: 131.5 });
    await save();
    expect(updatePaymentAmount).toHaveBeenCalledTimes(2);
    expect(result.current.amounts).toEqual({});
  });

  it("takes no new amount while one saves", async () => {
    const first = Promise.withResolvers<boolean>();
    vi.mocked(updatePaymentAmount).mockReturnValueOnce(first.promise);
    const { edit, result, startSave } = renderEdits();
    edit(131.5);
    const saving = startSave();
    edit(140);
    edit(undefined);
    expect(result.current.amounts).toEqual({ [electric.id]: 131.5 });
    void startSave();
    expect(updatePaymentAmount).toHaveBeenCalledOnce();
    await act(async () => {
      first.resolve(true);
      await saving;
    });
  });

  it("keeps an amount typed after a save, before the figures are read", async () => {
    const reading = Promise.withResolvers<undefined>();
    const { edit, invalidate, result, startSave } = renderEdits();
    invalidate.mockReturnValue(reading.promise);
    edit(131.5);
    const saving = startSave();
    await waitFor(() => {
      expect(result.current.saves[electric.id]?.state).toBe("saved");
    });
    edit(140);
    await act(async () => {
      reading.resolve(undefined);
      await saving;
    });
    expect(result.current.amounts).toEqual({ [electric.id]: 140 });
  });

  it("keeps the saved amount in its input until the figures can be read", async () => {
    const queryFn = vi.fn().mockResolvedValueOnce("before");
    const { client, edit, result, wrapper } = renderEdits();
    renderHook(
      () =>
        useQuery({
          queryFn,
          queryKey: ["ledger-figures", "uid-1"],
          retry: false,
        }),
      { wrapper },
    );
    await waitFor(() => {
      expect(client.getQueryData(["ledger-figures", "uid-1"])).toBe("before");
    });
    queryFn.mockRejectedValueOnce(new Error("offline"));
    edit(131.5);
    let saving = Promise.resolve();
    act(() => {
      saving = result.current.save(electric.id);
    });
    await waitFor(() => {
      expect(client.getQueryState(["ledger-figures", "uid-1"])?.status).toBe(
        "error",
      );
    });
    expect(result.current.amounts).toEqual({ [electric.id]: 131.5 });
    queryFn.mockResolvedValueOnce("after");
    await act(async () => {
      await client.refetchQueries({ queryKey: ["ledger-figures", "uid-1"] });
      await saving;
    });
    expect(result.current.amounts).toEqual({});
  });

  it("reads the figures again when their first read was under way", async () => {
    const early = Promise.withResolvers<string>();
    const queryFn = vi
      .fn()
      .mockReturnValueOnce(early.promise)
      .mockResolvedValueOnce("after");
    const { client, edit, result, save, wrapper } = renderEdits();
    renderHook(
      () => useQuery({ queryFn, queryKey: ["ledger-figures", "uid-1"] }),
      { wrapper },
    );
    edit(131.5);
    await save();
    early.resolve("before");
    await act(() => early.promise);
    expect(client.getQueryData(["ledger-figures", "uid-1"])).toBe("after");
    expect(result.current.amounts).toEqual({});
  });

  it("says that a save failed, with a retry that needs no row", async () => {
    vi.mocked(updatePaymentAmount).mockRejectedValueOnce(new Error("offline"));
    const { edit, result, save } = renderEdits();
    edit(131.5);
    await save();
    expect(showSaveFailureToast).toHaveBeenCalledExactlyOnceWith(
      SAVE_FAILURE_TOAST_COPY.billPaymentFailed({
        day: "Jan 20",
        name: electric.name,
      }),
      expect.any(Function),
    );
    act(() => {
      vi.mocked(showSaveFailureToast).mock.lastCall?.[1]?.();
    });
    await waitFor(() => {
      expect(result.current.amounts).toEqual({});
    });
    expect(updatePaymentAmount).toHaveBeenCalledTimes(2);
  });

  it("saves an amount still being typed when its month is left", async () => {
    const { edit, rerender, result } = renderEdits();
    edit(131.5);
    rerender({ month: "2027-02" });
    await waitFor(() => {
      expect(result.current.amounts).toEqual({});
    });
    expect(updatePaymentAmount).toHaveBeenCalledOnce();
  });

  it("doesn't send a failed amount again as the page is left", async () => {
    vi.mocked(updatePaymentAmount).mockRejectedValueOnce(new Error("offline"));
    const { edit, save, unmount } = renderEdits();
    edit(131.5);
    await save();
    unmount();
    expect(updatePaymentAmount).toHaveBeenCalledOnce();
  });

  it("drops the edit of a payment that has gone", async () => {
    vi.mocked(updatePaymentAmount).mockResolvedValueOnce(false);
    const { edit, result, save } = renderEdits();
    edit(131.5);
    await save();
    expect(result.current.amounts).toEqual({});
  });

  it("saves nothing for a payment not edited", async () => {
    const { save } = renderEdits();
    await save();
    expect(updatePaymentAmount).not.toHaveBeenCalled();
  });
});
