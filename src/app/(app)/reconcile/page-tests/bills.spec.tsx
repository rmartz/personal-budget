import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  reconciliationState,
  renderPage,
  storedMonth,
  storedState,
} from "@/app/(app)/reconcile/page-tests/fixtures";
import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView";
import { RECONCILE_FIELD_SAVE_VIEW_COPY as FIELD_COPY } from "@/components/reconcile/ReconcileFieldSaveView.copy";
import { RECONCILE_VIEW_COPY } from "@/components/reconcile/ReconcileView.copy";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { updatePaymentAmount } from "@/services/payment-amount";
import { patchReconciliation } from "@/services/reconciliations";

const mockUseReconciliation = vi.fn();

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));
vi.mock("@/hooks/use-funded-savings-goals", () => ({
  useFundedSavingsGoals: () => ({ available: 0, posted: [], records: [] }),
}));
vi.mock("@/hooks/use-reconciliation", () => ({
  useReconciliation: (...args: unknown[]): unknown =>
    mockUseReconciliation(...args),
}));
vi.mock("@/hooks/use-stored-reconciliation", () => ({
  useStoredReconciliation: () => storedState(storedMonth),
}));
vi.mock("@/services/payment-amount", () => ({
  updatePaymentAmount: vi.fn(() => Promise.resolve(true)),
}));
vi.mock("@/services/reconciliations", () => ({
  getReconciliation: vi.fn(() => Promise.resolve(null)),
  getReconciliationStatus: vi.fn(() =>
    Promise.resolve({ hasEnded: false, reconciliation: null }),
  ),
  patchReconciliation: vi.fn(() => Promise.resolve(new Date())),
}));

const electric = makeBillPayment({
  amount: 120,
  date: "2026-12-20",
  estimated: true,
  id: "electric_2026-12-20",
  name: "Electric",
});

beforeEach(() => {
  mockUseReconciliation.mockReturnValue({
    ...reconciliationState(true),
    accountBills: [
      {
        accountId: "a1",
        accountName: "Checking",
        payments: [{ ...electric, accountId: "a1" }],
        window: { from: "2026-12-10", to: "2027-01-09" },
      },
    ],
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const electricInput = () =>
  screen.getByLabelText<HTMLInputElement>(
    COPY.amountAriaLabel({ day: "Dec 20", name: "Electric" }),
  );

describe("ReconcilePage — Bill payments", () => {
  it("leaves the text, caret and focus alone when a save finishes", async () => {
    const saving = Promise.withResolvers<boolean>();
    vi.mocked(updatePaymentAmount).mockReturnValueOnce(saving.promise);
    renderPage();
    const input = electricInput();
    input.focus();
    // An unfinished amount, which a reformat would change.
    fireEvent.change(input, { target: { value: "131.5" } });
    input.setSelectionRange(2, 2);
    await waitFor(
      () => {
        expect(updatePaymentAmount).toHaveBeenCalledOnce();
      },
      { timeout: 2000 },
    );
    saving.resolve(true);
    expect(await screen.findByText(FIELD_COPY.saved)).toBeDefined();
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe("131.5");
    expect(input.selectionStart).toBe(2);
  });

  it("keeps what was typed when the save fails", async () => {
    vi.mocked(updatePaymentAmount).mockRejectedValueOnce(new Error("offline"));
    renderPage();
    fireEvent.change(electricInput(), { target: { value: "131.5" } });
    fireEvent.blur(electricInput());
    expect(
      await screen.findByRole("button", {
        name: FIELD_COPY.retry("Electric"),
      }),
    ).toBeDefined();
    expect(electricInput().value).toBe("131.50");
  });

  it("saves the amount to the payment in its Ledger, not to the month", async () => {
    renderPage();
    fireEvent.change(electricInput(), { target: { value: "131.5" } });
    fireEvent.blur(electricInput());
    await waitFor(() => {
      expect(updatePaymentAmount).toHaveBeenCalledExactlyOnceWith(
        "uid-1",
        "home",
        electric.id,
        131.5,
      );
    });
    expect(patchReconciliation).not.toHaveBeenCalled();
  });

  it("saves an amount still being typed when the page is left", async () => {
    renderPage();
    fireEvent.change(electricInput(), { target: { value: "131.5" } });
    cleanup();
    await waitFor(() => {
      expect(updatePaymentAmount).toHaveBeenCalledExactlyOnceWith(
        "uid-1",
        "home",
        electric.id,
        131.5,
      );
    });
  });

  it("adds a Bill to a Ledger the user chooses", () => {
    renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: RECONCILE_VIEW_COPY.actionAddBill }),
    );
    expect(screen.getByLabelText(BILL_DIALOG_COPY.ledgerLabel)).toBeDefined();
  });
});
