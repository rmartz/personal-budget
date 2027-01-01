import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  RECONCILE_BILLS_VIEW_COPY as COPY,
  ReconcileBillsView,
} from "@/components/reconcile/ReconcileBillsView";
import { useBillAmountEdits } from "@/hooks/use-bill-amount-edits";
import { useReconciliation } from "@/hooks/use-reconciliation";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { getLedgerMonthFigures } from "@/services/ledger-figures";
import { updatePaymentAmount } from "@/services/payment-amount";

const read = vi.hoisted(() => ({ error: undefined, isLoading: false }));

vi.mock("@/hooks/use-credit-cards", () => ({
  useCreditCards: () => ({
    ...read,
    creditCards: [],
    isFetching: false,
    loadedCards: [],
    refreshFailed: false,
  }),
}));
vi.mock("@/hooks/use-holding-values", () => ({
  useHoldingValues: () => ({ ...read, hasUnreadable: false, values: [] }),
}));
vi.mock("@/hooks/use-investment-accounts", () => ({
  useInvestmentAccounts: () => ({
    ...read,
    accounts: [],
    hasUnreadable: false,
  }),
}));
vi.mock("@/hooks/use-investment-trades", () => ({
  useInvestmentTrades: () => ({ ...read, hasUnreadable: false, trades: [] }),
}));
vi.mock("@/hooks/use-primary-account-setting", () => ({
  usePrimaryAccountSetting: () => ({
    ...read,
    chosenPrimaryAccountId: undefined,
  }),
}));
// Early is Primary while its Bills come to more than Late's $500 float.
vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => ({
    ...read,
    reconciliationAccounts: [
      {
        id: "early",
        name: "Early",
        targetFloat: 0,
        tier: ReconciliationAccountTier.ShortTerm,
      },
      {
        id: "late",
        name: "Late",
        targetFloat: 500,
        tier: ReconciliationAccountTier.ShortTerm,
      },
    ],
  }),
}));
vi.mock("@/hooks/use-reconciliation-posture", () => ({
  useReconciliationPosture: () => ({ ...read, posture: Posture.Aggressive }),
}));
vi.mock("@/services/ledger-figures", () => ({
  getLedgerMonthFigures: vi.fn(),
}));
vi.mock("@/services/payment-amount", () => ({
  updatePaymentAmount: vi.fn(),
}));

const MONTH = "2026-05";
const entries = {
  accountBalances: { early: 1000, late: 100 },
  alreadyInvestedThisMonth: 0,
  cardBalances: {},
  holdingBalances: {},
  paidBillPayments: { electric: true },
} as const;

/** What the Ledgers hold, which a save changes. */
let stored: Record<string, number>;

beforeEach(() => {
  stored = { Electric: 600, Water: 10 };
  vi.mocked(updatePaymentAmount).mockImplementation(
    (_uid, _ledgerId, id, amount) => {
      stored[id] = amount;
      return Promise.resolve(true);
    },
  );
  vi.mocked(getLedgerMonthFigures).mockImplementation(() =>
    Promise.resolve({
      billPayments: Object.entries(stored).map(([name, amount]) =>
        makeBillPayment({
          amount,
          billId: name,
          date: "2026-05-25",
          estimated: true,
          id: name,
          name,
        }),
      ),
      ledgers: [],
      nearbyBillPayments: [],
      scheduledCash: {},
      scheduledDeposits: 0,
      scheduledToInvest: 0,
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function Bills() {
  const edits = useBillAmountEdits("uid-1", MONTH);
  const { bills, outcome } = useReconciliation("uid-1", MONTH, entries);
  return (
    <>
      <ReconcileBillsView
        bills={bills}
        editedAmounts={edits.amounts}
        onAmountChange={edits.setAmount}
        onLeave={edits.leave}
        onPaidChange={vi.fn()}
        onRetry={edits.retry}
        saves={edits.saves}
      />
      <output data-testid="primary">{outcome.result?.primaryAccountId}</output>
    </>
  );
}

const input = (name: string) =>
  screen.getByLabelText<HTMLInputElement>(
    COPY.amountAriaLabel({ day: "May 25", name }),
  );
const typeIn = (name: string, value: string) => {
  fireEvent.change(input(name), { target: { value } });
};
async function renderBills() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Bills />
    </QueryClientProvider>,
  );
  await screen.findByRole("list", { name: COPY.heading });
}

describe("Bill rows, when a saved amount changes which account is Primary", () => {
  it("keep their place, their focus and the text being typed", async () => {
    await renderBills();
    const water = input("Water");
    typeIn("Electric", "6");
    fireEvent.blur(input("Electric"));
    water.focus();
    typeIn("Water", "2.5");
    water.setSelectionRange(1, 1);
    // Read with Electric's new amount, and then with Water's.
    await waitFor(
      () => {
        expect(stored).toEqual({ Electric: 6, Water: 2.5 });
        expect(vi.mocked(getLedgerMonthFigures).mock.calls.length).toBe(3);
      },
      { timeout: 2000 },
    );
    await waitFor(() => {
      expect(screen.getByTestId("primary").textContent).toBe("late");
    });
    expect(
      screen
        .getAllByRole("textbox")
        .map((box) => box.getAttribute("aria-label")),
    ).toEqual(
      ["Electric", "Water"].map((name) =>
        COPY.amountAriaLabel({ day: "May 25", name }),
      ),
    );
    expect(input("Water")).toBe(water);
    expect(document.activeElement).toBe(water);
    expect(water.value).toBe("2.5");
    expect(water.selectionStart).toBe(1);
  });
});

describe("A paid payment at its Bill's estimate (#1375)", () => {
  /** Shows Electric, paid at its $120 estimate, and confirms that. */
  async function confirmElectric() {
    let isEstimated = true;
    vi.mocked(getLedgerMonthFigures).mockImplementation(() =>
      Promise.resolve({
        billPayments: [
          makeBillPayment({
            amount: 120,
            date: "2026-05-01",
            estimated: isEstimated,
            id: "electric",
            name: "Electric",
          }),
        ],
        ledgers: [],
        nearbyBillPayments: [],
        scheduledCash: {},
        scheduledDeposits: 0,
        scheduledToInvest: 0,
      }),
    );
    vi.mocked(updatePaymentAmount).mockImplementation(() => {
      isEstimated = false;
      return Promise.resolve(true);
    });
    await renderBills();
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.costConfirmAriaLabel({
          amount: "$120.00",
          day: "May 1",
          name: "Electric",
        }),
      }),
    );
  }

  it("saves its estimate as the actual cost in one click", async () => {
    await confirmElectric();
    expect(updatePaymentAmount).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      expect.any(String),
      "electric",
      120,
    );
  });

  it("doesn't ask again when the page is opened afresh", async () => {
    await confirmElectric();
    cleanup();
    await renderBills();
    expect(screen.queryByText(COPY.costNeeded)).toBeNull();
  });
});
