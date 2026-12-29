import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, vi } from "vitest";

import {
  BILL_AMOUNT_SAVE_DELAY_MS,
  useBillAmountEdits,
} from "@/hooks/use-bill-amount-edits";
import { useLedgersInMonth } from "@/hooks/use-ledgers-in-month";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { getLedgerMonthFigures } from "@/services/ledger-figures";
import { updatePaymentAmount } from "@/services/payment-amount";

export const electric = makeBillPayment({
  amount: 120,
  date: "2027-01-20",
  estimated: true,
  id: "electric_2027-01-20",
});
const water = makeBillPayment({ id: "water_2027-01-21" });
export const { id } = electric;

/** Fake timers, saves that succeed, and figures that can be read. */
export function setUpEdits() {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(updatePaymentAmount).mockResolvedValue(true);
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [electric, water],
      ledgers: [],
    });
  });

  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
    vi.useRealTimers();
  });
}

export const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** Lets what is under way finish, without reaching the next pause. */
export const settle = () => wait(10);
export const pause = () => wait(BILL_AMOUNT_SAVE_DELAY_MS);
export const sentAmounts = () =>
  vi.mocked(updatePaymentAmount).mock.calls.map(([, , , amount]) => amount);

/** The next save stays under way until it is resolved or rejected. */
export function holdNextSave() {
  const saving = Promise.withResolvers<boolean>();
  vi.mocked(updatePaymentAmount).mockReturnValueOnce(saving.promise);
  return saving;
}

/** With the figures it edits, which are read once as the page opens. */
export async function renderEdits() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const { rerender, result, unmount } = renderHook(
    ({ month }) => {
      const edits = useBillAmountEdits("uid-1", month);
      useLedgersInMonth("uid-1", month, "2027-01-15", edits.hasFocus);
      return edits;
    },
    {
      initialProps: { month: "2027-01" },
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(QueryClientProvider, { client }, children),
    },
  );
  await settle();
  vi.mocked(getLedgerMonthFigures).mockClear();
  const focus = () => {
    act(() => {
      result.current.changeFocus(true);
    });
  };
  /** Leaves the input for another control among the Bills. */
  const moveOn = () => {
    act(() => {
      result.current.leave(id);
    });
  };
  return {
    blur: () => {
      moveOn();
      act(() => {
        result.current.changeFocus(false);
      });
    },
    client,
    focus,
    moveOn,
    rerender,
    retry: () => {
      act(() => {
        result.current.retry(id);
      });
    },
    shown: () => result.current.amounts,
    state: () => result.current.saves[id]?.state,
    type: (amount: number | undefined) => {
      focus();
      act(() => {
        result.current.setAmount(electric, amount);
      });
    },
    unmount,
  };
}
