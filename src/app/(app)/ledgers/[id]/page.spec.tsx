import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LedgerDetailPage from "@/app/(app)/ledgers/[id]/page";
import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import {
  LEDGER_DETAIL_COPY,
  LEDGER_GOALS_SUMMARY_COPY,
  LEDGER_NOT_FOUND_COPY,
} from "@/components/ledger-detail/copy";

const ready = { isLoading: false, error: undefined };
const reads = vi.hoisted(() => ({
  auth: {},
  createBill: vi.fn(),
  goals: {},
  ledgers: {},
  transactions: {},
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "ledger-1" }),
  usePathname: () => "/ledgers/ledger-1",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/services/bills", () => ({
  createBill: reads.createBill,
  updateBill: vi.fn(),
}));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => reads.auth,
}));
vi.mock("@/hooks/use-ledgers", () => ({ useLedgers: () => reads.ledgers }));
vi.mock("@/hooks/use-savings-goals", () => ({
  useSavingsGoals: () => reads.goals,
}));
// The Bill dialogs' "Paid from" (#1291), which these specs don't open.
vi.mock("@/hooks/use-credit-cards", () => ({
  useCreditCards: () => ({ loadedCards: [] }),
}));
vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => ({ loadedAccounts: [] }),
}));
vi.mock("@/hooks/use-transactions", () => ({
  useTransactions: () => reads.transactions,
}));

afterEach(cleanup);
beforeEach(() => {
  reads.auth = { user: { uid: "uid-1" }, loading: false };
  reads.ledgers = {
    ledgers: [
      {
        id: "ledger-1",
        name: "Vacation",
        cashBalance: 0,
        investmentBalance: 0,
      },
    ],
    isLoading: false,
    error: null,
  };
  reads.transactions = { transactions: [], ...ready };
  reads.goals = { savingsGoals: [], ...ready };
});

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LedgerDetailPage />
    </QueryClientProvider>,
  );
}

const nextSteps = () => screen.queryByText(LEDGER_DETAIL_COPY.nextStepsTitle);

describe("LedgerDetailPage", () => {
  it("offers next steps once everything loaded empty", () => {
    renderPage();
    expect(nextSteps()).not.toBeNull();
  });

  it("does not offer next steps while transactions load", () => {
    reads.transactions = { transactions: [], ...ready, isLoading: true };
    renderPage();
    expect(nextSteps()).toBeNull();
  });

  it("does not offer next steps while goals load", () => {
    reads.goals = { savingsGoals: [], ...ready, isLoading: true };
    renderPage();
    expect(nextSteps()).toBeNull();
  });

  it("shows the error when transactions fail to load", () => {
    reads.transactions = { transactions: [], ...ready, error: new Error("no") };
    renderPage();
    expect(screen.getByRole("alert")).toBeDefined();
  });

  it("shows the error when goals fail to load", () => {
    reads.goals = { savingsGoals: [], ...ready, error: new Error("no") };
    renderPage();
    expect(screen.getByRole("alert")).toBeDefined();
  });

  it("shows the error when the ledger fails to load", () => {
    reads.ledgers = { ledgers: [], isLoading: false, error: new Error("500") };
    renderPage();
    expect(screen.getByRole("alert")).toBeDefined();
  });

  it("shows no error when only a refetch of the cached ledgers failed", () => {
    reads.ledgers = { ...reads.ledgers, error: new Error("500") };
    renderPage();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  describe("adding a Bill (#1346)", () => {
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const enter = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });

    // With nothing to list, the page shows its next steps instead.
    const trip = {
      closedPeriods: [],
      fundedAmount: 0,
      id: "trip",
      ledgerId: "ledger-1",
      name: "Trip",
      priority: 1,
      purchases: [],
      targetAmount: 500,
    };

    function addBill() {
      window.history.replaceState(null, "", "/ledgers/ledger-1");
      reads.goals = { savingsGoals: [trip], ...ready };
      renderPage();
      click(LEDGER_GOALS_SUMMARY_COPY.addBillButton);
      enter(BILL_DIALOG_COPY.nameLabel, "Rent");
      enter(BILL_DIALOG_COPY.amountLabel, "600");
      click(BILL_DIALOG_COPY.createButton);
    }

    it("opens the Bills tab once it is saved", async () => {
      reads.createBill.mockResolvedValue(undefined);
      addBill();
      await waitFor(() => {
        expect(window.location.search).toBe("?tab=bills");
      });
    });

    it("stays on its tab when the save fails", async () => {
      reads.createBill.mockRejectedValue(new Error("offline"));
      addBill();
      await screen.findByText(BILL_DIALOG_COPY.submitError);
      expect(window.location.search).toBe("");
    });
  });

  describe("a ledger ID that matches no ledger", () => {
    const notFound = () =>
      screen.queryByRole("heading", { name: LEDGER_NOT_FOUND_COPY.title });
    const otherLedger = {
      id: "ledger-2",
      name: "Groceries",
      cashBalance: 0,
      investmentBalance: 0,
    };

    it("says the ledger was not found once the ledgers loaded", () => {
      reads.ledgers = { ledgers: [otherLedger], isLoading: false, error: null };
      renderPage();
      expect(notFound()).not.toBeNull();
    });

    it("offers no deposit, expense or goal actions", () => {
      reads.ledgers = { ledgers: [otherLedger], isLoading: false, error: null };
      renderPage();
      const actions = [
        LEDGER_DETAIL_COPY.addDepositButton,
        LEDGER_DETAIL_COPY.addExpenseButton,
        LEDGER_GOALS_SUMMARY_COPY.addGoalButton,
      ].filter((name) => screen.queryByRole("button", { name }) !== null);
      expect(actions).toEqual([]);
    });

    it("waits while signing in, before the ledgers query can run", () => {
      reads.auth = { user: undefined, loading: true };
      reads.ledgers = { ledgers: [], isLoading: false, error: null };
      renderPage();
      expect(notFound()).toBeNull();
    });

    it("waits while the ledgers load", () => {
      reads.ledgers = { ledgers: [], isLoading: true, error: null };
      renderPage();
      expect(notFound()).toBeNull();
    });

    it("leaves the message out when the first load failed", () => {
      reads.ledgers = {
        ledgers: [],
        isLoading: false,
        error: new Error("500"),
      };
      renderPage();
      expect(notFound()).toBeNull();
    });

    it("leaves the message out when a refetch failed", () => {
      reads.ledgers = {
        ledgers: [otherLedger],
        isLoading: false,
        error: new Error("500"),
      };
      renderPage();
      expect(notFound()).toBeNull();
    });
  });
});
