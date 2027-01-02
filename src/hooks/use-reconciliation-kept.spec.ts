import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useReconciliation } from "@/hooks/use-reconciliation";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { makeLedgerMonthFigures } from "@/lib/reconciliation/fixtures";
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
    accounts: [{ id: "stocks", name: "Stocks", targetPercent: 100 }],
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
  useReconciliationPosture: () => ({ ...read, posture: Posture.Conservative }),
}));
vi.mock("@/services/ledger-figures", () => ({
  getLedgerMonthFigures: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient();
  return createElement(QueryClientProvider, { client }, children);
}

/** May 2027, with the $300 of Holdings $100 ahead since April's unsold sale. */
async function tradeWith(monthlyInvestmentTarget: number) {
  vi.mocked(getLedgerMonthFigures).mockResolvedValue({
    billPayments: [],
    earlierMonths: [{ called: -100, invested: 200, month: "2027-04" }],
    ledgers: [
      makeLedgerMonthFigures({
        cashBalance: 0,
        investmentBalance: 200 + monthlyInvestmentTarget,
        monthlyInvestmentTarget,
      }),
    ],
    scheduledDeposits: 0,
    scheduledToInvest: 0,
  });
  const { result } = renderHook(
    () =>
      useReconciliation("uid-1", "2027-05", {
        accountBalances: { checking: 1000 },
        alreadyInvestedThisMonth: 0,
        cardBalances: {},
        holdingBalances: { stocks: 300 },
        paidBillPayments: {},
      }),
    { wrapper },
  );
  await waitFor(() => {
    expect(result.current.isLoading).toBe(false);
  });
  return result.current.outcome.result?.trade;
}

describe("useReconciliation — investments kept from a sale (#1432)", () => {
  it("doesn't sell them as a gain", async () => {
    expect(await tradeWith(0)).toMatchObject({ amount: 0, kept: 100 });
  });

  it("fills a buy with them", async () => {
    expect(await tradeWith(250)).toMatchObject({
      amount: 150,
      buyAlreadyHeld: 100,
    });
  });
});
