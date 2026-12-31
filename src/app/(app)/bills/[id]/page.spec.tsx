import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import BillDetailPage from "@/app/(app)/bills/[id]/page";
import { BILL_DELETE_DIALOG_COPY } from "@/components/bills/BillDeleteDialog";
import { BILL_DETAIL_VIEW_COPY as COPY } from "@/components/bills/BillDetailView";
import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { BILLS_VIEW_COPY } from "@/components/bills/BillsView";
import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { EDIT_TRANSACTION_DIALOG_COPY } from "@/components/ledger-transactions/EditTransactionDialog";
import { makeBillHistory } from "@/lib/bills/bill-tests/entry-fixtures";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

const mocks = vi.hoisted(() => ({
  deleteBill: vi.fn(),
  editBill: vi.fn(),
  editPayment: vi.fn(),
  funded: vi.fn(),
  history: vi.fn(),
  replace: vi.fn(),
  skipPayment: vi.fn(),
  toastError: vi.fn(),
  useBillPayments: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "insurance" }),
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));
vi.mock("@/hooks/use-bill-payments", () => ({
  useBillPayments: (...args: unknown[]): unknown =>
    mocks.useBillPayments(...args),
}));
vi.mock("@/hooks/use-funded-savings-goals", () => ({
  useFundedSavingsGoals: (...args: unknown[]): unknown => mocks.funded(...args),
}));
vi.mock("@/hooks/use-ledgers", () => ({
  useLedgers: () => ({ ledgers: [{ id: "home", name: "Home" }] }),
}));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));
vi.mock("@/hooks/use-bills", () => ({
  useBillActions: () => ({
    deleteBill: mocks.deleteBill,
    editBill: mocks.editBill,
  }),
  useBillHistory: (...args: unknown[]): unknown => mocks.history(...args),
}));
vi.mock("@/hooks/use-credit-cards", () => ({
  useCreditCards: () => ({ loadedCards: [] }),
}));
vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => ({ loadedAccounts: [] }),
}));

const { bill } = makeBillHistory();
const upcoming: BudgetLedgerTransaction = {
  amount: 600,
  billDueOn: "2027-03-03",
  createdAt: new Date("2027-01-01T12:00:00Z"),
  date: "2027-03-03",
  description: "Car Insurance",
  estimated: true,
  goalId: "insurance",
  id: "insurance_2027-03-03",
  ledgerId: "home",
  order: "a0",
  type: BudgetLedgerTransactionType.Expense,
};
const funded = {
  available: 500,
  budgets: [bill],
  error: undefined,
  isLoading: false,
  posted: [],
  postedThrough: "2027-01-02",
  records: [bill],
  scheduled: [upcoming],
};
const editLabel = COPY.editPaymentAriaLabel({ day: "Mar 3, 2027" });

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

function confirmSkip() {
  click(
    LEDGER_TRANSACTION_LIST_COPY.skipAriaLabel({ description: "Mar 3, 2027" }),
  );
  click(LEDGER_TRANSACTION_LIST_COPY.skipBillPaymentButton);
}

function confirmDelete() {
  click(COPY.editButton);
  click(BILL_DIALOG_COPY.deleteButton);
  click(BILL_DELETE_DIALOG_COPY.confirmButton);
}

const none = { error: undefined, history: undefined, isLoading: false };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.deleteBill.mockResolvedValue(undefined);
  mocks.editBill.mockResolvedValue(undefined);
  mocks.editPayment.mockResolvedValue(undefined);
  mocks.funded.mockReturnValue(funded);
  mocks.skipPayment.mockResolvedValue(undefined);
  mocks.useBillPayments.mockReturnValue({
    editPayment: mocks.editPayment,
    isEditing: false,
    skipPayment: mocks.skipPayment,
  });
  mocks.history.mockReturnValue({ ...none, history: makeBillHistory() });
});
afterEach(cleanup);

describe("BillDetailPage", () => {
  it("shows the Bill the URL names", () => {
    render(<BillDetailPage />);
    expect(mocks.history).toHaveBeenLastCalledWith("uid-1", "insurance");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Car Insurance",
    );
  });

  it("says when there is no such Bill", () => {
    mocks.history.mockReturnValue(none);
    render(<BillDetailPage />);
    expect(screen.getByText(COPY.notFoundTitle)).toBeDefined();
  });

  it("says when it failed to load", () => {
    mocks.history.mockReturnValue({ ...none, error: new Error("offline") });
    render(<BillDetailPage />);
    expect(screen.getByRole("alert").textContent).toBe(COPY.loadError);
  });

  it("saves an edit to the Bill in its Ledger", async () => {
    render(<BillDetailPage />);
    fireEvent.click(screen.getByRole("button", { name: COPY.editButton }));
    fireEvent.change(screen.getByLabelText(BILL_DIALOG_COPY.nameLabel), {
      target: { value: "Auto Insurance" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: BILL_DIALOG_COPY.saveButton }),
    );
    await waitFor(() => {
      expect(mocks.editBill).toHaveBeenCalledExactlyOnceWith(
        "home",
        "insurance",
        expect.objectContaining({ name: "Auto Insurance" }),
      );
    });
  });

  it("saves an estimated payment's actual amount", async () => {
    render(<BillDetailPage />);
    click(editLabel);
    fireEvent.change(
      screen.getByLabelText(EDIT_TRANSACTION_DIALOG_COPY.amountLabel),
      { target: { value: "612.40" } },
    );
    click(EDIT_TRANSACTION_DIALOG_COPY.submitButton);
    await waitFor(() => {
      expect(mocks.editPayment).toHaveBeenCalledExactlyOnceWith({
        data: {
          amount: 612.4,
          date: "2027-03-03",
          description: "Car Insurance",
          notes: "",
          shownAmount: 600,
        },
        id: "insurance_2027-03-03",
      });
    });
  });

  it("reads the Ledger the Bill is on", () => {
    render(<BillDetailPage />);
    expect(mocks.funded).toHaveBeenLastCalledWith("uid-1", "home");
  });

  it("changes payments on the Ledger the Bill is on", () => {
    render(<BillDetailPage />);
    expect(mocks.useBillPayments).toHaveBeenLastCalledWith("uid-1", "home");
  });

  it("closes a payment's edit when the Bill is gone", () => {
    const { rerender } = render(<BillDetailPage />);
    click(editLabel);
    mocks.history.mockReturnValue(none);
    rerender(<BillDetailPage />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    ["is loading", { ...funded, isLoading: true }],
    ["failed to load", { ...funded, error: new Error("offline") }],
  ])("offers no payment edit while the Ledger %s", (_state, read) => {
    mocks.funded.mockReturnValue(read);
    render(<BillDetailPage />);
    expect(screen.queryByRole("button", { name: editLabel })).toBeNull();
  });

  it("says when a payment to edit has left the Ledger", () => {
    mocks.funded.mockReturnValue({ ...funded, scheduled: [] });
    render(<BillDetailPage />);
    click(editLabel);
    expect(mocks.toastError).toHaveBeenCalledExactlyOnceWith(
      COPY.paymentGoneError,
    );
  });

  it("skips a payment once confirmed", () => {
    render(<BillDetailPage />);
    confirmSkip();
    expect(mocks.skipPayment).toHaveBeenCalledExactlyOnceWith(
      "insurance_2027-03-03",
    );
  });

  it("says when a skip fails", async () => {
    mocks.skipPayment.mockRejectedValue(new Error("offline"));
    render(<BillDetailPage />);
    confirmSkip();
    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledExactlyOnceWith(COPY.skipError);
    });
  });

  it("deletes the Bill from its Ledger", () => {
    render(<BillDetailPage />);
    confirmDelete();
    expect(mocks.deleteBill).toHaveBeenCalledExactlyOnceWith(
      "home",
      "insurance",
    );
  });

  it("opens the Bills page once the Bill is deleted", async () => {
    render(<BillDetailPage />);
    confirmDelete();
    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledExactlyOnceWith("/bills");
    });
  });

  it("stays on the page the user opened while the delete ran", async () => {
    const deleting = Promise.withResolvers<undefined>();
    mocks.deleteBill.mockReturnValue(deleting.promise);
    const { unmount } = render(<BillDetailPage />);
    confirmDelete();
    unmount();
    await act(async () => {
      deleting.resolve(undefined);
      await deleting.promise;
    });
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("offers nothing on the Bill while it is being deleted", () => {
    mocks.deleteBill.mockReturnValue(Promise.withResolvers().promise);
    render(<BillDetailPage />);
    confirmDelete();
    expect(screen.queryByRole("button", { name: COPY.editButton })).toBeNull();
  });

  it("doesn't call the Bill missing while its delete finishes", () => {
    mocks.deleteBill.mockReturnValue(Promise.withResolvers().promise);
    const { rerender } = render(<BillDetailPage />);
    confirmDelete();
    mocks.history.mockReturnValue(none);
    rerender(<BillDetailPage />);
    expect(screen.queryByText(COPY.notFoundTitle)).toBeNull();
  });

  it("stays on the Bill when its delete fails", async () => {
    mocks.deleteBill.mockRejectedValue(new Error("offline"));
    render(<BillDetailPage />);
    confirmDelete();
    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledExactlyOnceWith(
        BILLS_VIEW_COPY.deleteError,
      );
    });
    expect(mocks.replace).not.toHaveBeenCalled();
  });
});
