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
  cashEnteredOn: { checking: "2026-05-20" },
  holdingBalances: {},
};

describe("useReconciliation — Bill payments (#1291)", () => {
  const electric = makeBillPayment({
    amount: 120,
    date: "2026-06-05",
    estimated: true,
    id: "electric_2026-06-05",
    isPosted: false,
  });

  function renderWithBill(monthEntries: LiveMonthEntries = entries) {
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [electric],
      ledgers: [],
    });
    return renderHook(
      () => useReconciliation("uid-1", "2026-05", monthEntries),
      { wrapper: sharedWrapper() },
    );
  }

  it("lists the payments the outcome counted under their account", async () => {
    const { result } = renderWithBill();
    await waitFor(() => {
      expect(result.current.accountBills).toMatchObject([
        {
          accountId: "checking",
          payments: [{ id: electric.id }],
          window: { from: "2026-05-20", to: "2026-06-19" },
        },
      ]);
    });
    expect(result.current.outcome.result?.tierTargets.shortTerm).toBe(120);
    expect(result.current.outcome.estimatedExpenseIds).toEqual([electric.id]);
  });

  it("counts an entered amount only once it is saved", async () => {
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [electric],
      ledgers: [],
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
    });
    act(() => {
      result.current.edits.leave(electric.id);
    });
    await waitFor(() => {
      expect(everyday()).toBe(131.5);
    });
    expect(result.current.edits.amounts).toEqual({});
  });

  it("shows a blank account's Bills from today", async () => {
    vi.useFakeTimers({
      now: new Date(2026, 5, 1, 12),
      toFake: ["Date"],
    });
    const { result } = renderWithBill({
      ...entries,
      accountBalances: {},
      cashEnteredOn: {},
    });
    await waitFor(() => {
      expect(result.current.accountBills).toMatchObject([
        { window: { from: "2026-06-01", to: "2026-06-30" } },
      ]);
    });
  });
});
