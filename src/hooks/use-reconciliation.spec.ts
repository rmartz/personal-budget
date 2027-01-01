import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useReconciliation } from "@/hooks/use-reconciliation";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { HoldingValue } from "@/lib/firebase/schema/holding-values";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import { Posture } from "@/lib/firebase/schema/investments";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { makeHoldingValue } from "@/lib/investment-trades/fixtures";
import { makeLedgerMonthFigures } from "@/lib/reconciliation/fixtures";

const checking: ReconciliationAccount = {
  id: "checking",
  name: "Checking",
  tier: ReconciliationAccountTier.ShortTerm,
};

const mockAccounts = vi.fn(() => ({
  error: undefined as Error | undefined,
  isLoading: false,
  reconciliationAccounts: [checking],
}));
const mockCards = vi.fn(() => ({
  creditCards: [] as CreditCard[],
  error: undefined as Error | undefined,
  isLoading: false,
  isFetching: false,
  loadedCards: [] as CreditCard[] | undefined,
  refreshFailed: false,
}));
const mockGetLedgerMonthFigures = vi.fn();

vi.mock("@/hooks/use-credit-cards", () => ({
  useCreditCards: () => mockCards(),
}));

vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => mockAccounts(),
}));

const holdingsRead = vi.hoisted(() => ({ hasUnreadable: false }));

vi.mock("@/hooks/use-investment-accounts", () => ({
  useInvestmentAccounts: () => ({
    hasUnreadable: holdingsRead.hasUnreadable,
    accounts: [{ id: "stocks", name: "Stocks", targetPercent: 100 }],
    error: undefined,
    isLoading: false,
  }),
}));

const tradesRead = vi.hoisted(() => ({
  hasUnreadable: false,
  trades: [] as InvestmentTrade[],
}));

vi.mock("@/hooks/use-investment-trades", () => ({
  useInvestmentTrades: () => ({
    error: undefined,
    hasUnreadable: tradesRead.hasUnreadable,
    isLoading: false,
    trades: tradesRead.trades,
  }),
}));

const valuesRead = vi.hoisted(() => ({
  values: [] as HoldingValue[],
}));

vi.mock("@/hooks/use-holding-values", () => ({
  useHoldingValues: () => ({
    error: undefined,
    hasUnreadable: false,
    isLoading: false,
    values: valuesRead.values,
  }),
}));

vi.mock("@/hooks/use-primary-account-setting", () => ({
  usePrimaryAccountSetting: () => ({
    chosenPrimaryAccountId: undefined,
    error: undefined,
    isLoading: false,
  }),
}));

vi.mock("@/hooks/use-reconciliation-posture", () => ({
  useReconciliationPosture: () => ({
    error: undefined,
    isLoading: false,
    posture: Posture.Aggressive,
  }),
}));

vi.mock("@/services/ledger-figures", () => ({
  getLedgerMonthFigures: (month: string): unknown =>
    mockGetLedgerMonthFigures(month),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  holdingsRead.hasUnreadable = false;
  onlineManager.setOnline(true);
});

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return createElement(QueryClientProvider, { client }, children);
}

const nothingScheduled = { scheduledDeposits: 0, scheduledToInvest: 0 };

const entries = {
  accountBalances: { checking: 1000 },
  alreadyInvestedThisMonth: 0,
  cardBalances: {},
  holdingBalances: { stocks: 300 },
  paidBillPayments: {},
};

describe("useReconciliation", () => {
  it("gives a result when every holding could be read", async () => {
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [],
    });
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.outcome.result).toBeDefined();
    });
  });

  function mockLoadedCards(creditCards: CreditCard[]) {
    mockCards.mockReturnValue({
      creditCards,
      error: undefined,
      isLoading: false,
      isFetching: false,
      loadedCards: [],
      refreshFailed: false,
    });
  }

  function withLaterAccount(monthEntries = entries) {
    mockAccounts.mockReturnValue({
      error: undefined,
      isLoading: false,
      reconciliationAccounts: [
        checking,
        { ...checking, createdMonth: "2026-06", id: "savings" },
      ],
    });
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [],
    });
    return renderHook(
      () => useReconciliation("uid-1", "2026-05", monthEntries),
      { wrapper },
    );
  }

  it("leaves an account added after the month out of its outcome", async () => {
    const { result } = withLaterAccount();
    await waitFor(() => {
      expect(result.current.outcome.result).toBeDefined();
    });
  });

  it("still gives a row to an account added after the month", () => {
    const { result } = withLaterAccount();
    expect(result.current.accounts.map((a) => a.id)).toEqual([
      "checking",
      "savings",
    ]);
  });

  it("lists a card's statement under an account of the month's own setup", () => {
    mockLoadedCards([
      { id: "rewards", name: "Rewards Card", payingAccountId: "savings" },
    ]);
    const { result } = withLaterAccount({
      ...entries,
      cardBalances: { rewards: { statementBalance: 210 } },
    });
    expect(result.current.cardPayments.map((p) => p.accountId)).toEqual([
      "checking",
    ]);
  });

  it("lists a card's pending charges under the inferred Primary account with no Savings (#1422)", async () => {
    mockLoadedCards([{ id: "rewards", name: "Rewards Card" }]);
    const { result } = withLaterAccount({
      ...entries,
      cardBalances: { rewards: { statementBalance: 210, totalBalance: 300 } },
    });
    await waitFor(() => {
      expect(result.current.cardReserves[0]?.accountId).toBe("checking");
    });
  });

  it("names the payer of a card added after the month", () => {
    mockLoadedCards([
      { createdMonth: "2026-06", id: "rewards", name: "Rewards Card" },
    ]);
    const { result } = withLaterAccount();
    expect(result.current.cardPayments.map((p) => p.cardId)).toEqual([
      "rewards",
    ]);
  });

  it("gives no result while a holding can't be read", async () => {
    holdingsRead.hasUnreadable = true;
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [],
    });
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.outcome.result).toBeUndefined();
  });

  it("requests the ledger figures for the selected month", async () => {
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [],
    });
    renderHook(() => useReconciliation("uid-1", "2026-05", entries), {
      wrapper,
    });
    await waitFor(() => {
      expect(mockGetLedgerMonthFigures).toHaveBeenCalledWith("2026-05");
    });
  });

  it("reports that there are no ledgers once they load", async () => {
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [],
    });
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.hasNoLedgers).toBe(true);
    });
  });

  it("doesn't report no ledgers when their first deposits are scheduled", async () => {
    mockGetLedgerMonthFigures.mockResolvedValue({
      billPayments: [],
      ledgers: [],
      scheduledDeposits: 600,
      scheduledToInvest: 0,
    });
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.hasNoLedgers).toBe(false);
  });

  it("doesn't report no ledgers while they load", () => {
    mockGetLedgerMonthFigures.mockReturnValue(new Promise(() => undefined));
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    expect(result.current.hasNoLedgers).toBe(false);
  });

  it("reports a refresh while the ledger figures are being fetched", () => {
    mockGetLedgerMonthFigures.mockReturnValue(new Promise(() => undefined));
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    expect(result.current.isRefreshing).toBe(true);
  });

  it("reports a refresh while the ledger figures wait for the network", () => {
    onlineManager.setOnline(false);
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    expect(result.current.isRefreshing).toBe(true);
  });

  it("reports a refresh while the cards are being fetched", async () => {
    mockCards.mockReturnValue({
      creditCards: [],
      error: undefined,
      isLoading: false,
      isFetching: true,
      loadedCards: [],
      refreshFailed: false,
    });
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [],
    });
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.hasNoLedgers).toBe(true);
    });
    expect(result.current.isRefreshing).toBe(true);
  });

  it("computes the recommendation from the month's ledger figures", async () => {
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [
        // No ledger cash, so checking covers it and nothing is sold for cash.
        makeLedgerMonthFigures({
          cashBalance: 0,
          investmentBalance: 550,
          monthlyInvestmentTarget: 250,
        }),
      ],
    });
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.outcome.result?.recommendedInvestment).toBe(250);
    });
  });

  it("counts the month's recorded trades as already traded (#1080)", async () => {
    tradesRead.trades = [
      {
        amount: 100,
        createdAt: new Date("2026-05-03T12:00:00.000Z"),
        date: "2026-05-03",
        holdingId: "stocks",
        id: "trade-1",
        kind: "buy",
      },
    ];
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [
        makeLedgerMonthFigures({
          cashBalance: 0,
          investmentBalance: 550,
          monthlyInvestmentTarget: 250,
        }),
      ],
    });
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    await waitFor(() => {
      expect(
        result.current.outcome.result?.trade?.alreadyInvestedThisMonth,
      ).toBe(100);
    });
    tradesRead.trades = [];
  });

  it("gives no result while a recorded trade can't be read", async () => {
    tradesRead.hasUnreadable = true;
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [],
    });
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.outcome.result).toBeUndefined();
    tradesRead.hasUnreadable = false;
  });

  it("reports a missing holding balance", () => {
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [],
    });
    const { result } = renderHook(
      () =>
        useReconciliation("uid-1", "2026-05", {
          ...entries,
          holdingBalances: {},
        }),
      { wrapper },
    );
    expect(result.current.outcome.missingHoldingIds).toEqual(["stocks"]);
  });

  it("counts a holding with no balance at its estimate (#1080)", () => {
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [],
    });
    valuesRead.values = [
      makeHoldingValue({ date: "2026-05-02", holdingId: "stocks" }),
    ];
    const { result } = renderHook(
      () =>
        useReconciliation("uid-1", "2026-05", {
          ...entries,
          holdingBalances: {},
        }),
      { wrapper },
    );
    valuesRead.values = [];
    expect(result.current.outcome.estimatedHoldingIds).toEqual(["stocks"]);
  });

  it("reports a card with a balance missing", () => {
    mockCards.mockReturnValue({
      creditCards: [{ id: "rewards", name: "Rewards Card" }],
      error: undefined,
      isLoading: false,
      isFetching: false,
      loadedCards: [{ id: "rewards", name: "Rewards Card" }],
      refreshFailed: false,
    });
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [],
    });
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    expect(result.current.outcome.missingCardIds).toEqual(["rewards"]);
  });

  it("surfaces an error loading the cards", () => {
    const error = new Error("cards failed");
    mockCards.mockReturnValue({
      creditCards: [],
      error,
      isLoading: false,
      isFetching: false,
      loadedCards: undefined,
      refreshFailed: false,
    });
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [],
    });
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    expect(result.current.error).toBe(error);
  });

  it("is loading while the cards load", async () => {
    mockCards.mockReturnValue({
      creditCards: [],
      error: undefined,
      isLoading: true,
      isFetching: false,
      loadedCards: undefined,
      refreshFailed: false,
    });
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [],
    });
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    await waitFor(() => {
      expect(mockGetLedgerMonthFigures).toHaveResolved();
    });
    expect(result.current.isLoading).toBe(true);
  });

  it("surfaces a subscription error", () => {
    const error = new Error("permission denied");
    mockAccounts.mockReturnValue({
      error,
      isLoading: false,
      reconciliationAccounts: [checking],
    });
    mockGetLedgerMonthFigures.mockResolvedValue({
      ...nothingScheduled,
      billPayments: [],
      ledgers: [],
    });
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    expect(result.current.error).toBe(error);
  });

  it("is loading while the ledger figures are pending", () => {
    mockGetLedgerMonthFigures.mockReturnValue(new Promise(() => undefined));
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    expect(result.current.isLoading).toBe(true);
  });

  it("stays loading while the ledger figures wait for the network", () => {
    onlineManager.setOnline(false);
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    expect(result.current.isLoading).toBe(true);
  });

  it("surfaces a ledger figures error", async () => {
    const error = new Error("figures failed");
    mockGetLedgerMonthFigures.mockRejectedValue(error);
    const { result } = renderHook(
      () => useReconciliation("uid-1", "2026-05", entries),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.error).toBe(error);
    });
  });

  it.each([
    ["keeps the last figures", "hasNoLedgers", true],
    ["reports no load error", "error", undefined],
  ] as const)("%s when a refetch fails", async (_name, key, expected) => {
    mockGetLedgerMonthFigures
      .mockResolvedValueOnce({
        billPayments: [],
        ledgers: [],
        ...nothingScheduled,
      })
      .mockRejectedValue(new Error("figures failed"));
    const { result } = renderHook(
      () => ({
        client: useQueryClient(),
        reconciliation: useReconciliation("uid-1", "2026-05", entries),
      }),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.reconciliation.isLoading).toBe(false);
    });
    void result.current.client.refetchQueries({ queryKey: ["ledger-figures"] });
    await waitFor(() => {
      expect(result.current.reconciliation.refreshFailed).toBe(true);
    });
    expect(result.current.reconciliation[key]).toBe(expected);
  });
});
