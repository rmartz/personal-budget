import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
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
  cashEnteredOn: { early: "2026-05-20", late: "2026-05-20" },
  holdingBalances: {},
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
          date: "2026-06-05",
          estimated: true,
          id: name,
          name,
        }),
      ),
      ledgers: [],
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function Bills() {
  const edits = useBillAmountEdits("uid-1", MONTH);
  const { accountBills } = useReconciliation(
    "uid-1",
    MONTH,
    entries,
    undefined,
    edits.hasFocus,
  );
  return (
    <>
      <ReconcileBillsView
        accountBills={accountBills}
        editedAmounts={edits.amounts}
        onAmountChange={edits.setAmount}
        onFocusChange={edits.changeFocus}
        onLeave={edits.leave}
        onRetry={edits.retry}
        saves={edits.saves}
      />
      <button type="button">Elsewhere</button>
    </>
  );
}

const input = (name: string) =>
  screen.getByLabelText<HTMLInputElement>(
    COPY.amountAriaLabel({ day: "Jun 5", name }),
  );
const typeIn = (name: string, value: string) => {
  fireEvent.change(input(name), { target: { value } });
};
const accountOf = (name: string) =>
  input(name).closest("ul")?.getAttribute("aria-label");

async function renderBills() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Bills />
    </QueryClientProvider>,
  );
  await screen.findByRole("list", { name: "Early" });
}

/** Long enough for figures that shouldn't be read to have been. */
const waitAWhile = () => new Promise((resolve) => setTimeout(resolve, 100));

describe("Bill rows, when a saved amount changes which account is Primary", () => {
  it("stay while the next Bill is typed in, and move once it is left", async () => {
    await renderBills();
    input("Electric").focus();
    typeIn("Electric", "6");
    // Where Tab stops between the two inputs.
    within(input("Electric").closest("li") ?? document.body)
      .getByRole("button")
      .focus();
    await waitFor(() => {
      expect(stored["Electric"]).toBe(6);
    });
    await waitAWhile();
    expect(accountOf("Water")).toBe("Early");
    input("Water").focus();
    typeIn("Water", "2");
    await waitFor(
      () => {
        expect(stored["Water"]).toBe(2);
      },
      { timeout: 2000 },
    );
    await waitAWhile();
    expect(accountOf("Water")).toBe("Early");
    expect(document.activeElement).toBe(input("Water"));
    typeIn("Water", "25");

    screen.getByRole("button", { name: "Elsewhere" }).focus();
    await waitFor(() => {
      expect(accountOf("Water")).toBe("Late");
    });
    expect(stored).toEqual({ Electric: 6, Water: 25 });
    expect(input("Water").value).toBe("25.00");
  });

  it("stay while the amount itself is typed, its text and caret alone", async () => {
    await renderBills();
    input("Electric").focus();
    typeIn("Electric", "6.5");
    input("Electric").setSelectionRange(1, 1);
    await waitFor(
      () => {
        expect(stored["Electric"]).toBe(6.5);
      },
      { timeout: 2000 },
    );
    await waitAWhile();
    expect(accountOf("Electric")).toBe("Early");
    expect(document.activeElement).toBe(input("Electric"));
    expect(input("Electric").value).toBe("6.5");
    expect(input("Electric").selectionStart).toBe(1);
  });
});
