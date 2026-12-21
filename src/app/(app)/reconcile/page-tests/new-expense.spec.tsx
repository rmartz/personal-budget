import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  reconciliationState,
  renderPage,
  storedState,
} from "@/app/(app)/reconcile/page-tests/fixtures";
import { EXPENSE_PAID_FROM_FIELD_COPY } from "@/components/expenses/ExpensePaidFromField/ExpensePaidFromField.copy";
import { CREATE_EXPENSE_DIALOG_COPY } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog.copy";
import { RECONCILE_VIEW_COPY } from "@/components/reconcile/ReconcileView.copy";
import {
  currentReconciliationMonth,
  shiftReconciliationMonth,
} from "@/lib/reconciliation/reconciliation-month";
import { createReconciliationExpense } from "@/services/reconciliation-expenses";

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));

vi.mock("@/hooks/use-reconciliation", () => ({
  useReconciliation: () => reconciliationState(false),
}));

vi.mock("@/services/reconciliation-expenses", () => ({
  createReconciliationExpense: vi.fn(),
}));

vi.mock("@/hooks/use-stored-reconciliation", () => ({
  useStoredReconciliation: () => storedState(null),
}));

vi.mock("@/services/reconciliations", () => ({
  getReconciliation: vi.fn(() => Promise.resolve(null)),
  getReconciliationStatus: vi.fn(() =>
    Promise.resolve({ hasEnded: false, reconciliation: null }),
  ),
  patchReconciliation: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function addGym(month?: string) {
  renderPage(month);
  fireEvent.click(
    await screen.findByRole("button", {
      name: RECONCILE_VIEW_COPY.actionNewExpense,
    }),
  );
  fireEvent.change(
    screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.nameLabel),
    {
      target: { value: "Gym" },
    },
  );
  fireEvent.change(
    screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.amountLabel),
    { target: { value: "40" } },
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: CREATE_EXPENSE_DIALOG_COPY.submitButton,
    }),
  );
}

describe("ReconcilePage — new expense", () => {
  it("dates an expense added while an earlier month is open to that month", async () => {
    const originalTZ = process.env["TZ"];
    process.env["TZ"] = "America/New_York";
    // 06:00 on 1 December in New York: November has ended there, but not at
    // UTC−12, so it is still open.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T11:00:00.000Z"));
    try {
      await addGym("2026-11");
      await waitFor(() => {
        expect(createReconciliationExpense).toHaveBeenCalledExactlyOnceWith(
          "uid-1",
          expect.objectContaining({ createdMonth: "2026-11" }),
        );
      });
    } finally {
      vi.useRealTimers();
      if (originalTZ === undefined) delete process.env["TZ"];
      else process.env["TZ"] = originalTZ;
    }
  });

  it("dates an expense added while next month is open to this month", async () => {
    await addGym(shiftReconciliationMonth(currentReconciliationMonth(), 1));
    await waitFor(() => {
      expect(createReconciliationExpense).toHaveBeenCalledExactlyOnceWith(
        "uid-1",
        expect.objectContaining({ createdMonth: currentReconciliationMonth() }),
      );
    });
  });

  it("creates an expense charged to a card", async () => {
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", {
        name: RECONCILE_VIEW_COPY.actionNewExpense,
      }),
    );
    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.nameLabel),
      { target: { value: "Gym" } },
    );
    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.amountLabel),
      { target: { value: "40" } },
    );
    fireEvent.change(
      screen.getByLabelText(EXPENSE_PAID_FROM_FIELD_COPY.label),
      {
        target: { value: "rewards" },
      },
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: CREATE_EXPENSE_DIALOG_COPY.submitButton,
      }),
    );
    await waitFor(() => {
      expect(createReconciliationExpense).toHaveBeenCalledExactlyOnceWith(
        "uid-1",
        expect.objectContaining({ cardId: "rewards", name: "Gym" }),
      );
    });
  });
});
