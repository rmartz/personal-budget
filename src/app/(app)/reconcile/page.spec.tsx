import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RECONCILE_BALANCE_INPUTS_COPY } from "@/components/reconcile/ReconcileBalanceInputsView.copy";
import { RECONCILE_SAVE_BAR_VIEW_COPY } from "@/components/reconcile/ReconcileSaveBarView.copy";
import { RECONCILE_VIEW_COPY } from "@/components/reconcile/ReconcileView.copy";
import { savedReconciliationQueryKey } from "@/hooks/use-saved-reconciliation";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  makeReconciliation,
  makeReconciliationResult,
} from "@/lib/reconciliation/fixtures";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import {
  getReconciliation,
  saveReconciliation,
} from "@/services/reconciliations";

import ReconcilePage from "./page";

const mockUseReconciliation = vi.fn();

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));

vi.mock("@/hooks/use-reconciliation", () => ({
  useReconciliation: (...args: unknown[]): unknown =>
    mockUseReconciliation(...args),
}));

vi.mock("@/services/reconciliation-expenses", () => ({
  createReconciliationExpense: vi.fn(),
}));

vi.mock("@/services/reconciliations", () => ({
  getReconciliation: vi.fn(),
  saveReconciliation: vi.fn(),
}));

const result = makeReconciliationResult({ recommendedInvestment: 410 });

function reconciliationState(complete: boolean) {
  return {
    accounts: [
      { id: "a1", name: "Checking", tier: ReconciliationAccountTier.ShortTerm },
    ],
    error: undefined,
    expenses: [],
    holdings: [],
    isLoading: false,
    outcome: {
      completeness: {
        isComplete: complete,
        missingAccountIds: complete ? [] : ["a1"],
        missingExpenseIds: [],
      },
      holdingsNeeded: false,
      missingHoldingIds: [],
      result: complete ? result : undefined,
    },
    posture: Posture.Balanced,
  };
}

beforeEach(() => {
  mockUseReconciliation.mockReturnValue(reconciliationState(false));
  vi.mocked(getReconciliation).mockResolvedValue(undefined);
  vi.mocked(saveReconciliation).mockResolvedValue(makeReconciliation());
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderPage(setup?: (queryClient: QueryClient) => void) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  setup?.(queryClient);
  render(
    <QueryClientProvider client={queryClient}>
      <ReconcilePage />
    </QueryClientProvider>,
  );
  return queryClient;
}

function checkingInput(): HTMLInputElement {
  return screen.getByLabelText(
    RECONCILE_BALANCE_INPUTS_COPY.accountBalanceAriaLabel("Checking"),
  );
}

function lastEntries(): unknown {
  return mockUseReconciliation.mock.lastCall?.[2];
}

describe("ReconcilePage", () => {
  it("loads the month's saved entries", async () => {
    vi.mocked(getReconciliation).mockResolvedValue(
      makeReconciliation({
        accountBalances: { a1: 1800 },
        alreadyInvestedThisMonth: 60,
        expenseAmounts: { e1: 90 },
        holdingBalances: { h1: 4000 },
      }),
    );
    renderPage();
    await waitFor(() => {
      expect(lastEntries()).toEqual({
        accountBalances: { a1: 1800 },
        alreadyInvestedThisMonth: 60,
        expenseAmounts: { e1: 90 },
        holdingBalances: { h1: 4000 },
      });
    });
  });

  it("requests the current month's saved entries", async () => {
    renderPage();
    await waitFor(() => {
      expect(vi.mocked(getReconciliation)).toHaveBeenCalledWith(
        currentReconciliationMonth(),
      );
    });
  });

  it("saves the entries and result for the month", async () => {
    mockUseReconciliation.mockReturnValue(reconciliationState(true));
    renderPage();
    fireEvent.change(await waitFor(checkingInput), {
      target: { value: "500" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: RECONCILE_SAVE_BAR_VIEW_COPY.save }),
    );
    await waitFor(() => {
      expect(vi.mocked(saveReconciliation).mock.calls).toEqual([
        [
          currentReconciliationMonth(),
          {
            accountBalances: { a1: 500 },
            alreadyInvestedThisMonth: 0,
            expenseAmounts: {},
            holdingBalances: {},
            result,
          },
        ],
      ]);
    });
  });

  it("keeps the inputs when a later refetch fails", async () => {
    const queryClient = renderPage();
    await waitFor(checkingInput);
    vi.mocked(getReconciliation).mockRejectedValue(new Error("offline"));
    await act(() => queryClient.refetchQueries());
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(checkingInput()).toBeDefined();
  });

  it("reloads a saved month opened again before another month loaded", async () => {
    const saved = makeReconciliation({ accountBalances: { a1: 1800 } });
    vi.mocked(getReconciliation).mockImplementation((month) =>
      month === currentReconciliationMonth()
        ? Promise.resolve(saved)
        : new Promise(() => undefined),
    );
    renderPage();
    await waitFor(checkingInput);
    fireEvent.click(
      screen.getByRole("button", { name: RECONCILE_VIEW_COPY.nextMonth }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: RECONCILE_VIEW_COPY.previousMonth }),
    );
    await waitFor(() => {
      expect(checkingInput().value).toBe("1800");
    });
  });

  it("shows the load error when the month fails to load", async () => {
    vi.mocked(getReconciliation).mockRejectedValue(new Error("offline"));
    renderPage();
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe(
        RECONCILE_VIEW_COPY.loadError,
      );
    });
  });

  it("hides Save when the month fails to load", async () => {
    vi.mocked(getReconciliation).mockRejectedValue(new Error("offline"));
    renderPage();
    await waitFor(() => screen.getByRole("alert"));
    expect(
      screen.queryByRole("button", { name: RECONCILE_SAVE_BAR_VIEW_COPY.save }),
    ).toBeNull();
  });

  it("loads the month from fresh data rather than a stale cached copy", async () => {
    vi.mocked(getReconciliation).mockResolvedValue(
      makeReconciliation({ accountBalances: { a1: 2200 } }),
    );
    renderPage((queryClient) => {
      queryClient.setQueryData(
        savedReconciliationQueryKey("uid-1", currentReconciliationMonth()),
        null,
      );
    });
    await waitFor(() => {
      expect(checkingInput().value).toBe("2200");
    });
  });

  it("shows the saved result, noting today's settings would change it", async () => {
    mockUseReconciliation.mockReturnValue(reconciliationState(true));
    vi.mocked(getReconciliation).mockResolvedValue(
      makeReconciliation({
        accountBalances: {},
        alreadyInvestedThisMonth: 0,
        expenseAmounts: {},
        holdingBalances: {},
        result: makeReconciliationResult({ recommendedInvestment: 320 }),
      }),
    );
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByText(RECONCILE_VIEW_COPY.resultChangedSinceSave),
      ).toBeDefined();
    });
  });

  it("omits the incomplete note while a saved result is shown", async () => {
    vi.mocked(getReconciliation).mockResolvedValue(
      makeReconciliation({
        accountBalances: {},
        alreadyInvestedThisMonth: 0,
        expenseAmounts: {},
        holdingBalances: {},
      }),
    );
    renderPage();
    await waitFor(() =>
      screen.getByRole("button", { name: RECONCILE_SAVE_BAR_VIEW_COPY.save }),
    );
    expect(
      screen.queryByText(RECONCILE_SAVE_BAR_VIEW_COPY.incompleteNote),
    ).toBeNull();
  });

  it("offers to store a result for a month saved without one", async () => {
    mockUseReconciliation.mockReturnValue(reconciliationState(true));
    vi.mocked(getReconciliation).mockResolvedValue(
      makeReconciliation({
        accountBalances: {},
        alreadyInvestedThisMonth: 0,
        expenseAmounts: {},
        holdingBalances: {},
        result: undefined,
      }),
    );
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByText(RECONCILE_SAVE_BAR_VIEW_COPY.resultNowAvailable),
      ).toBeDefined();
    });
  });

  it("shows the month as saved once a save completes", async () => {
    mockUseReconciliation.mockReturnValue(reconciliationState(true));
    const savedAt = new Date("2026-12-08T15:00:00.000Z");
    vi.mocked(saveReconciliation).mockResolvedValue(
      makeReconciliation({
        accountBalances: { a1: 500 },
        alreadyInvestedThisMonth: 0,
        expenseAmounts: {},
        holdingBalances: {},
        month: currentReconciliationMonth(),
        result,
        savedAt,
      }),
    );
    renderPage();
    fireEvent.change(await waitFor(checkingInput), {
      target: { value: "500" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: RECONCILE_SAVE_BAR_VIEW_COPY.save }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole<HTMLButtonElement>("button", {
          name: RECONCILE_SAVE_BAR_VIEW_COPY.save,
        }).disabled,
      ).toBe(true);
    });
  });

  it("clears the entered values when the month changes", async () => {
    renderPage();
    fireEvent.change(await waitFor(checkingInput), {
      target: { value: "500" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: RECONCILE_VIEW_COPY.nextMonth }),
    );
    await waitFor(() => {
      expect(lastEntries()).toEqual({
        accountBalances: {},
        alreadyInvestedThisMonth: 0,
        expenseAmounts: {},
        holdingBalances: {},
      });
    });
  });
});
