import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  reconciliationState,
  renderPage,
  storedMonth,
  storedState,
} from "@/app/(app)/reconcile/page-tests/fixtures";
import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { RECONCILE_BALANCE_INPUTS_COPY } from "@/components/reconcile/ReconcileBalanceInputsView";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView";
import { RECONCILE_FIELD_SAVE_VIEW_COPY as FIELD_COPY } from "@/components/reconcile/ReconcileFieldSaveView.copy";
import { RECONCILE_SAVE_STATUS_VIEW_COPY as STATUS_COPY } from "@/components/reconcile/ReconcileSaveStatusView.copy";
import { RECONCILE_VIEW_COPY } from "@/components/reconcile/ReconcileView.copy";
import { todayCalendarDay } from "@/lib/dates";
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
  useReconciliation: (): unknown => mockUseReconciliation(),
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
    bills: [
      {
        billId: electric.billId,
        isBillDeleted: false,
        ledgerName: electric.ledgerName,
        name: electric.name,
        payments: [
          {
            ...electric,
            accountId: "a1",
            isPaid: false,
            isPaidByEntryDay: false,
          },
        ],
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
  it("marks a saved amount as saved, and announces it", async () => {
    renderPage();
    fireEvent.change(electricInput(), { target: { value: "131.5" } });
    fireEvent.blur(electricInput());
    await waitFor(() => {
      expect(
        screen.getAllByRole("status").map(({ textContent }) => textContent),
      ).toContain(STATUS_COPY.saved);
    });
    expect(screen.getAllByText(FIELD_COPY.saved)).toHaveLength(2);
  });

  it("never says a payment removed elsewhere was saved (#1338)", async () => {
    vi.mocked(updatePaymentAmount).mockResolvedValueOnce(false);
    renderPage();
    fireEvent.change(electricInput(), { target: { value: "131.5" } });
    fireEvent.blur(electricInput());
    expect(screen.getAllByText(STATUS_COPY.saving).length).toBeGreaterThan(0);
    await waitFor(() => {
      expect(screen.queryAllByText(STATUS_COPY.saving)).toEqual([]);
    });
    expect(screen.queryAllByText(FIELD_COPY.saved)).toEqual([]);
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

  it("saves a payment marked paid to the month at once (#1352)", async () => {
    renderPage();
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: COPY.paidAriaLabel({ day: "Dec 20", name: "Electric" }),
      }),
    );
    await waitFor(() => {
      expect(patchReconciliation).toHaveBeenCalledExactlyOnceWith(
        storedMonth.month,
        {
          paidBillPayments: {
            [electric.id]: {
              accountId: "a1",
              paidOn: todayCalendarDay(),
            },
          },
        },
        { keepalive: false },
      );
    });
    expect(updatePaymentAmount).not.toHaveBeenCalled();
  });

  it("enters an unchanged balance again as today's (#1352)", async () => {
    renderPage();
    fireEvent.click(
      screen.getByRole("button", {
        name: RECONCILE_BALANCE_INPUTS_COPY.stillCorrectAriaLabel({
          name: "Checking",
        }),
      }),
    );
    await waitFor(() => {
      expect(patchReconciliation).toHaveBeenCalledExactlyOnceWith(
        storedMonth.month,
        { accountBalances: storedMonth.accountBalances },
        { keepalive: false },
      );
    });
  });
});
