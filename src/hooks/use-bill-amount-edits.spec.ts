import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  useBillAmountEdits,
  withBillAmounts,
} from "@/hooks/use-bill-amount-edits";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { updateTransactionAndGoalPurchase } from "@/services/goal-purchase";

vi.mock("@/services/goal-purchase", () => ({
  updateTransactionAndGoalPurchase: vi.fn(),
}));

const electric = makeBillPayment({
  amount: 120,
  date: "2027-01-20",
  description: "Electric",
  estimated: true,
  id: "electric_2027-01-20",
});

beforeEach(() => {
  vi.mocked(updateTransactionAndGoalPurchase).mockResolvedValue(undefined);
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
  const { result } = renderHook(() => useBillAmountEdits("uid-1"), { wrapper });
  const edit = (amount: number | undefined) => {
    act(() => {
      result.current.setAmount(electric.id, amount);
    });
  };
  const save = () => act(() => result.current.save(electric));
  return { edit, invalidate, result, save };
}

describe("useBillAmountEdits", () => {
  it("shows an edit at once, unsaved", () => {
    const { edit, result } = renderEdits();
    edit(131.5);
    expect(result.current.amounts).toEqual({ [electric.id]: 131.5 });
    expect(result.current.saves[electric.id]?.state).toBe("pending");
    expect(updateTransactionAndGoalPurchase).not.toHaveBeenCalled();
  });

  it("saves the payment in its Ledger, changing only its amount", async () => {
    const { edit, save } = renderEdits();
    edit(131.5);
    await save();
    expect(updateTransactionAndGoalPurchase).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "home",
      electric.id,
      { amount: 131.5, date: "2027-01-20", description: "Electric" },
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
    ["the stored amount", 120],
  ])("drops %s without saving", async (_name, amount) => {
    const { edit, result, save } = renderEdits();
    edit(amount);
    await save();
    expect(updateTransactionAndGoalPurchase).not.toHaveBeenCalled();
    expect(result.current.amounts).toEqual({});
  });

  it("keeps an edit that failed to save, and saves it on a retry", async () => {
    vi.mocked(updateTransactionAndGoalPurchase).mockRejectedValueOnce(
      new Error("offline"),
    );
    const { edit, result, save } = renderEdits();
    edit(131.5);
    await save();
    expect(result.current.saves[electric.id]?.state).toBe("failed");
    expect(result.current.amounts).toEqual({ [electric.id]: 131.5 });
    await save();
    expect(updateTransactionAndGoalPurchase).toHaveBeenCalledTimes(2);
    expect(result.current.amounts).toEqual({});
  });

  it("keeps an amount typed while an earlier one saves", async () => {
    let finish = () => undefined as void;
    vi.mocked(updateTransactionAndGoalPurchase).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = () => {
          resolve(undefined);
        };
      }),
    );
    const { edit, result } = renderEdits();
    edit(131.5);
    let saving = Promise.resolve();
    act(() => {
      saving = result.current.save(electric);
    });
    edit(140);
    await act(async () => {
      finish();
      await saving;
    });
    expect(result.current.amounts).toEqual({ [electric.id]: 140 });
  });

  it("saves nothing for a payment not edited", async () => {
    const { save } = renderEdits();
    await save();
    expect(updateTransactionAndGoalPurchase).not.toHaveBeenCalled();
  });
});

describe("withBillAmounts", () => {
  it("lays an entered amount over the payment, no longer an estimate", () => {
    expect(withBillAmounts([electric], { [electric.id]: 131.5 })).toEqual([
      { ...electric, amount: 131.5, estimated: false },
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
