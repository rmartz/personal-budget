import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useBillPayments } from "@/hooks/use-bill-payments";
import { useBillHistory } from "@/hooks/use-bills";
import { makeBillHistory } from "@/lib/bills/bill-tests/entry-fixtures";
import { getBillHistory } from "@/services/bill-lists";
import {
  deleteTransactionAndGoalPurchase,
  updateTransactionAndGoalPurchase,
} from "@/services/goal-purchase";

vi.mock("@/services/bill-lists", () => ({
  getBillHistory: vi.fn(),
  getBills: vi.fn(),
}));
vi.mock("@/services/goal-purchase", () => ({
  deleteTransactionAndGoalPurchase: vi.fn(),
  updateTransactionAndGoalPurchase: vi.fn(),
}));

const paymentId = "insurance_2027-03-03";
const edit = {
  amount: 612.4,
  date: "2027-03-03",
  description: "Car Insurance",
} as const;

beforeEach(() => {
  vi.mocked(getBillHistory).mockResolvedValue(makeBillHistory());
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

/** The hook beside the Bill's payments, loaded. */
async function renderPayments() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  const { result } = renderHook(
    () => ({
      payments: useBillPayments("uid-1", "home"),
      shown: useBillHistory("uid-1", "insurance"),
    }),
    { wrapper },
  );
  await waitFor(() => {
    expect(result.current.shown.history?.payments).toHaveLength(2);
  });
  // What the next read finds.
  vi.mocked(getBillHistory).mockResolvedValue({
    ...makeBillHistory(),
    payments: [],
  });
  return result;
}

describe("useBillPayments", () => {
  it("edits the payment in the Bill's Ledger", async () => {
    const result = await renderPayments();
    await act(() =>
      result.current.payments.editPayment({ data: edit, id: paymentId }),
    );
    expect(updateTransactionAndGoalPurchase).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "home",
      paymentId,
      edit,
    );
  });

  it("skips the payment by deleting it from the Bill's Ledger", async () => {
    const result = await renderPayments();
    await act(() => result.current.payments.skipPayment(paymentId));
    expect(deleteTransactionAndGoalPurchase).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "home",
      paymentId,
    );
  });

  it.each([
    [
      "an edit",
      (p: ReturnType<typeof useBillPayments>) =>
        p.editPayment({ data: edit, id: paymentId }),
    ],
    [
      "a skip",
      (p: ReturnType<typeof useBillPayments>) => p.skipPayment(paymentId),
    ],
  ])("reads the payments again after %s", async (_name, run) => {
    const result = await renderPayments();
    await act(() => run(result.current.payments));
    await waitFor(() => {
      expect(result.current.shown.history?.payments).toEqual([]);
    });
  });

  it("reads the payments again when a save fails", async () => {
    const result = await renderPayments();
    vi.mocked(updateTransactionAndGoalPurchase).mockRejectedValue(
      new Error("offline"),
    );
    await act(async () => {
      await expect(
        result.current.payments.editPayment({ data: edit, id: paymentId }),
      ).rejects.toThrow("offline");
    });
    await waitFor(() => {
      expect(result.current.shown.history?.payments).toEqual([]);
    });
  });
});
