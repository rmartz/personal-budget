import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import BillDetailPage from "@/app/(app)/bills/[id]/page";
import { BILL_DETAIL_VIEW_COPY as COPY } from "@/components/bills/BillDetailView";
import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { makeBillHistory } from "@/lib/bills/bill-tests/entry-fixtures";

const mocks = vi.hoisted(() => ({ editBill: vi.fn(), history: vi.fn() }));

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "insurance" }) }));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));
vi.mock("@/hooks/use-bills", () => ({
  useBillActions: () => ({ editBill: mocks.editBill }),
  useBillHistory: (...args: unknown[]): unknown => mocks.history(...args),
}));
vi.mock("@/hooks/use-credit-cards", () => ({
  useCreditCards: () => ({ loadedCards: [] }),
}));
vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => ({ loadedAccounts: [] }),
}));

const none = { error: undefined, history: undefined, isLoading: false };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.editBill.mockResolvedValue(undefined);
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
});
