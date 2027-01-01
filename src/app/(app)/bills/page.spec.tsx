import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import BillsPage from "@/app/(app)/bills/page";
import { BILL_DELETE_DIALOG_COPY } from "@/components/bills/BillDeleteDialog";
import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { BILLS_VIEW_COPY as COPY } from "@/components/bills/BillsView";
import { stubSwipeActionsWidth } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/stub-actions-width";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";

const mocks = vi.hoisted(() => ({
  addBill: vi.fn(),
  bills: vi.fn(),
  deleteBill: vi.fn(),
  editBill: vi.fn(),
  ledgers: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));
vi.mock("@/hooks/use-bills", () => ({
  useBillActions: () => ({
    addBill: mocks.addBill,
    deleteBill: mocks.deleteBill,
    editBill: mocks.editBill,
  }),
  useBills: (): unknown => mocks.bills(),
}));
vi.mock("@/hooks/use-credit-cards", () => ({
  useCreditCards: () => ({ loadedCards: [] }),
}));
vi.mock("@/hooks/use-funded-savings-goals", () => ({
  useFundedSavingsGoals: () => ({ available: 0, posted: [], records: [] }),
}));
vi.mock("@/hooks/use-ledgers", () => ({
  useLedgers: () => ({ ledgers: mocks.ledgers() as unknown }),
}));
vi.mock("@/hooks/use-opening-free-money", () => ({
  useOpeningFreeMoney: () => 0,
}));
vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => ({ loadedAccounts: [] }),
}));

stubSwipeActionsWidth(160);

const loaded = { bills: [makeBillEntry()], error: undefined, isLoading: false };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.bills.mockReturnValue(loaded);
  mocks.ledgers.mockReturnValue([{ id: "home", name: "Home" }]);
  mocks.addBill.mockResolvedValue(undefined);
  mocks.deleteBill.mockResolvedValue(undefined);
  mocks.editBill.mockResolvedValue(undefined);
});
afterEach(cleanup);

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const enter = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("BillsPage", () => {
  it("lists the Bills", () => {
    render(<BillsPage />);
    expect(screen.getByRole("link", { name: "Car Insurance" })).toBeDefined();
  });

  it("says when they failed to load", () => {
    mocks.bills.mockReturnValue({ ...loaded, bills: [], error: new Error() });
    render(<BillsPage />);
    expect(screen.getByRole("alert").textContent).toBe(COPY.loadError);
  });

  it("adds a Bill to a Ledger", async () => {
    render(<BillsPage />);
    click(COPY.addButton);
    enter(BILL_DIALOG_COPY.nameLabel, "Internet");
    enter(BILL_DIALOG_COPY.amountLabel, "70");
    click(BILL_DIALOG_COPY.createButton);
    await waitFor(() => {
      expect(mocks.addBill).toHaveBeenCalledExactlyOnceWith(
        "home",
        expect.objectContaining({ name: "Internet", periodAmount: 70 }),
      );
    });
  });

  it("offers no Add before there is a Ledger", () => {
    mocks.ledgers.mockReturnValue([]);
    render(<BillsPage />);
    expect(screen.queryByRole("button", { name: COPY.addButton })).toBeNull();
  });

  it("saves an edit to the chosen Bill", async () => {
    render(<BillsPage />);
    click(COPY.editAriaLabel({ name: "Car Insurance" }));
    enter(BILL_DIALOG_COPY.nameLabel, "Auto Insurance");
    click(BILL_DIALOG_COPY.saveButton);
    await waitFor(() => {
      expect(mocks.editBill).toHaveBeenCalledExactlyOnceWith(
        "home",
        "insurance",
        expect.objectContaining({ name: "Auto Insurance", periodAmount: 600 }),
      );
    });
  });

  function confirmDelete() {
    render(<BillsPage />);
    click(COPY.deleteAriaLabel({ name: "Car Insurance" }));
    click(BILL_DELETE_DIALOG_COPY.confirmButton);
  }

  it("deletes the chosen Bill once confirmed", async () => {
    confirmDelete();
    await waitFor(() => {
      expect(mocks.deleteBill).toHaveBeenCalledExactlyOnceWith(
        "home",
        "insurance",
      );
    });
  });

  it("deletes a Bill from its Edit dialog and closes it", async () => {
    render(<BillsPage />);
    click(COPY.editAriaLabel({ name: "Car Insurance" }));
    click(BILL_DIALOG_COPY.deleteButton);
    click(BILL_DELETE_DIALOG_COPY.confirmButton);
    await waitFor(() => {
      expect(mocks.deleteBill).toHaveBeenCalledExactlyOnceWith(
        "home",
        "insurance",
      );
    });
    expect(screen.queryByText(BILL_DIALOG_COPY.editTitle)).toBeNull();
  });

  it("says when a delete failed", async () => {
    mocks.deleteBill.mockRejectedValue(new Error("offline"));
    confirmDelete();
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(COPY.deleteError);
    });
  });
});
