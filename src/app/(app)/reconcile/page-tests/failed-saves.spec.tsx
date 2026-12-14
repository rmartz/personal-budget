import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RECONCILE_SAVE_BAR_VIEW_COPY } from "@/components/reconcile/ReconcileSaveBarView.copy";
import {
  getReconciliation,
  ReconciliationConflictError,
  saveReconciliation,
} from "@/services/reconciliations";

import {
  checkingInput,
  enterChecking,
  opened,
  openMonth,
  reconciliationState,
  refreshTo,
  saveButton,
  savedElsewhere,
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

beforeEach(() => {
  mockUseReconciliation.mockReturnValue(reconciliationState(true));
  vi.mocked(getReconciliation).mockResolvedValue(opened);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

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

  /** Saves 5500 as above, but checking what is stored fails too. */
  async function saveAndLoseConnection() {
    const queryClient = await openMonth();
    enterChecking("5500");
    vi.mocked(saveReconciliation).mockRejectedValue(new Error("offline"));
    vi.mocked(getReconciliation).mockRejectedValue(new Error("offline"));
    fireEvent.click(saveButton());
    await screen.findByText(RECONCILE_SAVE_BAR_VIEW_COPY.saveError);
    return queryClient;
  }

  it.each([
    ["changed again", "5700"],
    ["changed back", "5000"],
  ])("keeps a value %s before a refresh finds it", async (_name, value) => {
    const queryClient = await saveAndLoseConnection();
    enterChecking(value);
    await refreshTo(queryClient, stored);
    await screen.findByText(RECONCILE_SAVE_BAR_VIEW_COPY.unsavedChanges);
    expect(checkingInput().value).toBe(value);
  });

  it("isn't asked about when a refresh finds it", async () => {
    const queryClient = await saveAndLoseConnection();
    enterChecking("5700");
    await refreshTo(queryClient, stored);
    await waitFor(() => {
      expect(screen.queryByRole("alert")).toBeNull();
    });
  });

  it("is recognized after a second save fails", async () => {
    const queryClient = await saveAndLoseConnection();
    enterChecking("5700");
    fireEvent.click(saveButton());
    await waitFor(() => {
      expect(saveReconciliation).toHaveBeenCalledTimes(2);
    });
    await screen.findByText(RECONCILE_SAVE_BAR_VIEW_COPY.saveError);
    await refreshTo(queryClient, stored);
    await waitFor(() => {
      expect(screen.queryByRole("alert")).toBeNull();
    });
  });

  it("drops the error for good once a refresh finds it", async () => {
    const queryClient = await saveAndLoseConnection();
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
