import type { QueryClient } from "@tanstack/react-query";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RECONCILE_SAVE_BAR_VIEW_COPY } from "@/components/reconcile/ReconcileSaveBarView.copy";
import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";
import {
  getReconciliation,
  ReconciliationConflictError,
  saveReconciliation,
} from "@/services/reconciliations";

import {
  checkingInput,
  enterChecking,
  reconciliationState,
  renderPage,
  result,
  saveButton,
  savedMonth,
} from "./fixtures";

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
  updateReconciliationExpense: vi.fn(),
}));

vi.mock("@/services/reconciliations", () => ({
  getReconciliation: vi.fn(),
  ReconciliationConflictError: class extends Error {},
  saveReconciliation: vi.fn(),
}));

const opened: Reconciliation = { ...savedMonth, expenseAmounts: {}, result };
const savedElsewhere: Reconciliation = {
  ...opened,
  accountBalances: { a1: 6200 },
  savedAt: new Date(opened.savedAt.getTime() + 60_000),
};

beforeEach(() => {
  mockUseReconciliation.mockReturnValue(reconciliationState(true));
  vi.mocked(getReconciliation).mockResolvedValue(opened);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function openMonth(): Promise<QueryClient> {
  const queryClient = renderPage();
  await waitFor(checkingInput);
  return queryClient;
}

/** Refreshes the saved month, as returning to the tab does. */
async function refreshTo(queryClient: QueryClient, saved: Reconciliation) {
  vi.mocked(getReconciliation).mockResolvedValue(saved);
  await queryClient.refetchQueries({ queryKey: ["reconciliation"] });
}

describe("ReconcilePage — a save that was stored but whose response was lost", () => {
  const stored = { ...savedElsewhere, accountBalances: { a1: 5500 } };

  /** Saves 5500. It is stored, but the page only sees a failure. */
  async function saveAndLoseResponse() {
    const queryClient = await openMonth();
    enterChecking("5500");
    vi.mocked(saveReconciliation).mockRejectedValueOnce(new Error("timed out"));
    vi.mocked(getReconciliation).mockResolvedValue(stored);
    fireEvent.click(saveButton());
    return queryClient;
  }

  it("counts as saved", async () => {
    await saveAndLoseResponse();
    await waitFor(() => {
      expect(saveButton().disabled).toBe(true);
      expect(
        screen.queryByText(RECONCILE_SAVE_BAR_VIEW_COPY.saving),
      ).toBeNull();
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("is what the next save replaces", async () => {
    await saveAndLoseResponse();
    await waitFor(() => {
      expect(
        screen.queryByText(RECONCILE_SAVE_BAR_VIEW_COPY.saving),
      ).toBeNull();
    });
    vi.mocked(saveReconciliation).mockResolvedValue(stored);
    enterChecking("5700");
    fireEvent.click(saveButton());
    await waitFor(() => {
      expect(vi.mocked(saveReconciliation).mock.lastCall?.[2]).toEqual(
        stored.savedAt,
      );
    });
  });

  it("drops the error for good once a refresh finds it", async () => {
    const queryClient = await openMonth();
    enterChecking("5500");
    vi.mocked(saveReconciliation).mockRejectedValue(new Error("offline"));
    vi.mocked(getReconciliation).mockRejectedValue(new Error("offline"));
    fireEvent.click(saveButton());
    await screen.findByText(RECONCILE_SAVE_BAR_VIEW_COPY.saveError);
    await refreshTo(queryClient, stored);
    await waitFor(() => {
      expect(screen.queryByRole("alert")).toBeNull();
    });
    enterChecking("5700");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("ReconcilePage — after a save refused with nothing edited", () => {
  it("drops the message at the next edit", async () => {
    vi.mocked(getReconciliation).mockResolvedValue({
      ...opened,
      result: undefined,
    });
    vi.mocked(saveReconciliation).mockRejectedValue(
      new ReconciliationConflictError(),
    );
    await openMonth();
    await waitFor(() => {
      expect(saveButton().disabled).toBe(false);
    });
    vi.mocked(getReconciliation).mockResolvedValue(savedElsewhere);
    fireEvent.click(saveButton());
    await screen.findByText(RECONCILE_SAVE_BAR_VIEW_COPY.saveConflict);
    enterChecking("6400");
    expect(
      screen.queryByText(RECONCILE_SAVE_BAR_VIEW_COPY.saveConflict),
    ).toBeNull();
  });
});
