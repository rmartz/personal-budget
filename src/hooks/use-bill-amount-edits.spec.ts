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
import {
  useBillAmountEdits,
  withBillAmounts,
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
  const { result, unmount } = renderHook(() => useBillAmountEdits("uid-1"), {
    wrapper,
  });
  const edit = (amount: number | undefined) => {
    act(() => {
      result.current.setAmount(electric.id, amount);
    });
  };
  const save = () => act(() => result.current.save(electric));
  return { client, edit, invalidate, result, save, unmount, wrapper };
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

  it("keeps an amount typed while an earlier one saves", async () => {
    const first = Promise.withResolvers<boolean>();
    vi.mocked(updatePaymentAmount).mockReturnValueOnce(first.promise);
    const { edit, result } = renderEdits();
    edit(131.5);
    let saving = Promise.resolve();
    act(() => {
      saving = result.current.save(electric);
    });
    edit(140);
    await act(async () => {
      first.resolve(true);
      await saving;
    });
    expect(result.current.amounts).toEqual({ [electric.id]: 140 });
  });

  it("sends a second amount only once the first is stored", async () => {
    const first = Promise.withResolvers<boolean>();
    vi.mocked(updatePaymentAmount).mockReturnValueOnce(first.promise);
    const { edit, result } = renderEdits();
    const saves: Promise<void>[] = [];
    const startSave = () => {
      act(() => {
        saves.push(result.current.save(electric));
      });
    };
    edit(131.5);
    startSave();
    // Back to what the first replaces: still sent, after it.
    edit(120);
    startSave();
    await act(() => Promise.resolve());
    expect(updatePaymentAmount).toHaveBeenCalledOnce();
    await act(async () => {
      first.resolve(true);
      await Promise.all(saves);
    });
    expect(
      vi.mocked(updatePaymentAmount).mock.calls.map(([, , , amount]) => amount),
    ).toEqual([131.5, 120]);
    expect(result.current.amounts).toEqual({});
  });

  it("stays over the old figures until they can be read again", async () => {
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
      saving = result.current.save(electric);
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

  it.each([
    { newer: undefined, shown: 1 },
    // The one typed since is on its way, so the failure doesn't matter.
    { newer: 140, shown: 0 },
  ])(
    "shows $shown failures after leaving, with $newer typed since",
    async ({ newer, shown }) => {
      const first = Promise.withResolvers<boolean>();
      vi.mocked(updatePaymentAmount).mockReturnValueOnce(first.promise);
      const { edit, result, unmount } = renderEdits();
      const saves: Promise<void>[] = [];
      for (const amount of [131.5, newer]) {
        if (amount === undefined) continue;
        edit(amount);
        act(() => {
          saves.push(result.current.save(electric));
        });
      }
      unmount();
      first.reject(new Error("offline"));
      await Promise.all(saves);
      expect(showSaveFailureToast).toHaveBeenCalledTimes(shown);
      // No Retry: it could overwrite an amount saved since.
      expect(
        vi.mocked(showSaveFailureToast).mock.lastCall?.[1],
      ).toBeUndefined();
    },
  );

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

describe("withBillAmounts", () => {
  it("lays an entered amount over the payment, no longer an estimate", () => {
    expect(withBillAmounts([electric], { [electric.id]: 131.5 })).toEqual([
      {
        ...electric,
        amount: 131.5,
        estimated: false,
        amountBeforeEdits: 120,
        unsavedChange: 11.5,
      },
    ]);
  });

  it("holds the amount from before the first edit once a save is read", () => {
    const saved = { ...electric, amount: 131.5, estimated: false };
    expect(withBillAmounts([saved], {}, new Map([[saved.id, 120]]))).toEqual([
      { ...saved, amountBeforeEdits: 120 },
    ]);
  });

  it.each([undefined, 0, 120])(
    "leaves the payment as stored for %s",
    (amount) => {
      expect(withBillAmounts([electric], { [electric.id]: amount })[0]).toBe(
        electric,
      );
    },
  );
});
