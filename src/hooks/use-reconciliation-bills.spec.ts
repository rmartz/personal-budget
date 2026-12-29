import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useBillAmountEdits } from "@/hooks/use-bill-amount-edits";
import { useReconciliation } from "@/hooks/use-reconciliation";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { updateTransactionAndGoalPurchase } from "@/services/goal-purchase";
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
vi.mock("@/services/goal-purchase", () => ({
  updateTransactionAndGoalPurchase: vi.fn(),
}));
vi.mock("@/services/ledger-figures", () => ({
  getLedgerMonthFigures: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.useRealTimers();
});

function wrapper({ children }: { children: ReactNode }) {
  return createElement(
    QueryClientProvider,
    { client: new QueryClient() },
    children,
  );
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

  function renderWithBill(
    monthEntries: LiveMonthEntries = entries,
    billAmounts?: Record<string, number | undefined>,
  ) {
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [electric],
      ledgers: [],
    });
    return renderHook(
      () =>
        useReconciliation(
          "uid-1",
          "2026-05",
          monthEntries,
          undefined,
          billAmounts,
        ),
      { wrapper },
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

  it("counts an entered amount before it is saved", async () => {
    const { result } = renderWithBill(entries, { [electric.id]: 150 });
    await waitFor(() => {
      expect(result.current.outcome.result?.tierTargets.shortTerm).toBe(150);
    });
    expect(result.current.outcome.estimatedExpenseIds).toEqual([]);
  });

  it("saves an edit from the row that already shows it", async () => {
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [electric],
      ledgers: [],
    });
    const { result } = renderHook(
      () => {
        const edits = useBillAmountEdits("uid-1");
        const month = useReconciliation(
          "uid-1",
          "2026-05",
          entries,
          undefined,
          edits.amounts,
        );
        return { edits, row: month.accountBills[0]?.payments[0] };
      },
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.row?.amount).toBe(120);
    });
    act(() => {
      result.current.edits.setAmount(electric.id, 131.5);
    });
    const { edits, row } = result.current;
    if (row === undefined) throw new Error("The payment has no row");
    expect(row.amount).toBe(131.5);
    await act(() => edits.save(row));
    expect(updateTransactionAndGoalPurchase).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      electric.ledgerId,
      electric.id,
      expect.objectContaining({ amount: 131.5 }),
    );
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
