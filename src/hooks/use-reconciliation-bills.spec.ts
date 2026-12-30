import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useBillAmountEdits } from "@/hooks/use-bill-amount-edits";
import { useReconciliation } from "@/hooks/use-reconciliation";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { getLedgerMonthFigures } from "@/services/ledger-figures";

const read = vi.hoisted(() => ({ error: undefined, isLoading: false }));

vi.mock("@/hooks/use-credit-cards", () => ({
  useCreditCards: () => ({
    ...read,
    creditCards: [],
    isFetching: false,
    loadedCards: [],
    refreshFailed: false,
  }),
}));
vi.mock("@/hooks/use-holding-values", () => ({
  useHoldingValues: () => ({ ...read, hasUnreadable: false, values: [] }),
}));
vi.mock("@/hooks/use-investment-accounts", () => ({
  useInvestmentAccounts: () => ({
    ...read,
    accounts: [],
    hasUnreadable: false,
  }),
}));
vi.mock("@/hooks/use-investment-trades", () => ({
  useInvestmentTrades: () => ({ ...read, hasUnreadable: false, trades: [] }),
}));
vi.mock("@/hooks/use-primary-account-setting", () => ({
  usePrimaryAccountSetting: () => ({
    ...read,
    chosenPrimaryAccountId: undefined,
  }),
}));
vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => ({
    ...read,
    reconciliationAccounts: [
      {
        id: "checking",
        name: "Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
    ],
  }),
}));
vi.mock("@/hooks/use-reconciliation-posture", () => ({
  useReconciliationPosture: () => ({ ...read, posture: Posture.Aggressive }),
}));
vi.mock("@/services/payment-amount", () => ({
  updatePaymentAmount: vi.fn(),
}));
vi.mock("@/services/ledger-figures", () => ({
  getLedgerMonthFigures: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.useRealTimers();
});

// One client for the whole test, however often it renders.
function sharedWrapper() {
  const client = new QueryClient();
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client }, children);
  };
}

type LiveMonthEntries = Parameters<typeof useReconciliation>[2];

const entries: LiveMonthEntries = {
  accountBalances: { checking: 1000 },
  alreadyInvestedThisMonth: 0,
  cardBalances: {},
  holdingBalances: {},
  paidBillPayments: {},
};

describe("useReconciliation — Bill payments (#1291)", () => {
  const electric = makeBillPayment({
    amount: 120,
    date: "2026-05-25",
    estimated: true,
    id: "electric_2026-05-25",
  });

  function renderWithBill(monthEntries: LiveMonthEntries = entries) {
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [electric],
      ledgers: [],
      nearbyBillPayments: [],
      scheduledCash: {},
      scheduledDeposits: 0,
      scheduledToInvest: 0,
    });
    return renderHook(
      () => useReconciliation("uid-1", "2026-05", monthEntries),
      { wrapper: sharedWrapper() },
    );
  }

  it("lists the Bills the outcome held", async () => {
    const { result } = renderWithBill();
    await waitFor(() => {
      expect(result.current.bills).toMatchObject([
        { payments: [{ accountId: "checking", id: electric.id }] },
      ]);
    });
    expect(result.current.outcome.result?.tierTargets.shortTerm).toBe(120);
    expect(result.current.outcome.estimatedExpenseIds).toEqual([electric.id]);
  });

  it("lists the Bills just outside the month apart, as far as it held them (#1360)", async () => {
    const rent = {
      ...makeBillPayment({ date: "2026-06-01", id: "rent_2026-06-01" }),
      due: "after" as const,
      isInLedgerFigures: false,
    };
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [electric],
      ledgers: [],
      nearbyBillPayments: [rent],
      scheduledCash: {},
      scheduledDeposits: 0,
      scheduledToInvest: 0,
    });
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper: sharedWrapper() },
    );
    await waitFor(() => {
      expect(result.current.nearbyBills).toMatchObject([
        { payments: [{ id: rent.id }] },
      ]);
    });
    expect(result.current.bills).toHaveLength(1);
    // $1,000 in the account, $120 of it for Electric, and Rent is $1,600.
    expect(result.current.outcome.result?.nearbyBills).toEqual({
      held: [{ amount: 880, id: rent.id }],
      stillToCome: 720,
    });
  });

  it("counts an entered amount only once it is saved", async () => {
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [electric],
      ledgers: [],
      nearbyBillPayments: [],
      scheduledCash: {},
      scheduledDeposits: 0,
      scheduledToInvest: 0,
    });
    const { result } = renderHook(
      () => ({
        edits: useBillAmountEdits("uid-1", "2026-05"),
        month: useReconciliation("uid-1", "2026-05", entries),
      }),
      { wrapper: sharedWrapper() },
    );
    const everyday = () =>
      result.current.month.outcome.result?.tierTargets.shortTerm;
    await waitFor(() => {
      expect(everyday()).toBe(120);
    });
    act(() => {
      result.current.edits.setAmount(electric, 131.5);
    });
    expect(everyday()).toBe(120);
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [{ ...electric, amount: 131.5, estimated: false }],
      ledgers: [],
      nearbyBillPayments: [],
      scheduledCash: {},
      scheduledDeposits: 0,
      scheduledToInvest: 0,
    });
    act(() => {
      result.current.edits.leave(electric.id);
    });
    await waitFor(() => {
      expect(everyday()).toBe(131.5);
    });
    expect(result.current.edits.amounts).toEqual({});
  });

  it("holds nothing for a payment marked paid (#1352)", async () => {
    const { result } = renderWithBill({
      ...entries,
      paidBillPayments: { [electric.id]: true },
    });
    await waitFor(() => {
      expect(result.current.bills).toMatchObject([
        { payments: [{ id: electric.id, isPaid: true }] },
      ]);
    });
    expect(result.current.outcome.result?.tierTargets.shortTerm).toBe(0);
  });
});

describe("useReconciliation — deposits scheduled for Ledgers (#1359)", () => {
  it("counts a past deposit as soon as its balances are entered again", async () => {
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [],
      enteredEarlier: [
        {
          before: "2026-05-10",
          ledgers: [],
          scheduledCash: {},
          scheduledDeposits: 300,
          scheduledToInvest: 0,
        },
      ],
      ledgers: [],
      nearbyBillPayments: [],
      scheduledCash: {},
      scheduledDeposits: 0,
      scheduledToInvest: 0,
    });
    const enteredOn = (day: string) => ({
      cash: {},
      cashDays: { checking: day },
      holdings: {},
    });
    const { rerender, result } = renderHook(
      ({ day }) =>
        useReconciliation("uid-1", "2026-05", entries, enteredOn(day)),
      {
        initialProps: { day: "2026-05-01" },
        wrapper: sharedWrapper(),
      },
    );
    await waitFor(() => {
      expect(result.current.outcome.result).toMatchObject({
        scheduledDeposits: { amount: 300, stillToCome: 0 },
        unallocatedCash: 700,
      });
    });
    rerender({ day: "2026-05-10" });
    expect(result.current.outcome.result?.scheduledDeposits).toBeUndefined();
    expect(vi.mocked(getLedgerMonthFigures).mock.calls.length).toBe(1);
  });
});
