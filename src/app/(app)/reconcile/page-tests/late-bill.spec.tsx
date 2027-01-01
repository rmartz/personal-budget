import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  checkingInput,
  enterChecking,
  renderPage,
  storedState,
} from "@/app/(app)/reconcile/page-tests/fixtures";
import { RECONCILE_BALANCE_INPUTS_COPY } from "@/components/reconcile/ReconcileBalanceInputsView";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView";
import { RECONCILE_RESULTS_VIEW_COPY as RESULTS_COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { todayCalendarDay } from "@/lib/dates";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  type FirebaseReconciliation,
  firebaseToReconciliation,
} from "@/lib/firebase/schema/reconciliations";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import type { ReconciliationPatch } from "@/lib/reconciliation/reconciliation-patch";
import { getLedgerMonthFigures } from "@/services/ledger-figures";
import { patchReconciliation } from "@/services/reconciliations";

const read = vi.hoisted(() => ({ error: undefined, isLoading: false }));
/** The month's stored record, which each save changes. */
const db = vi.hoisted((): { record: FirebaseReconciliation } => ({
  record: {},
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));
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
vi.mock("@/hooks/use-ledgers", () => ({
  useLedgers: () => ({ ...read, ledgers: [] }),
}));
vi.mock("@/hooks/use-primary-account-setting", () => ({
  usePrimaryAccountSetting: () => ({
    ...read,
    chosenPrimaryAccountId: undefined,
  }),
}));
vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => ({
    ...read,
    reconciliationAccounts: [
      {
        id: "a1",
        name: "Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
    ],
  }),
}));
vi.mock("@/hooks/use-reconciliation-posture", () => ({
  useReconciliationPosture: () => ({ ...read, posture: Posture.Aggressive }),
}));
vi.mock("@/hooks/use-stored-reconciliation", () => ({
  useStoredReconciliation: () =>
    storedState(firebaseToReconciliation("2026-12", db.record)),
}));
vi.mock("@/services/ledger-figures", () => ({
  getLedgerMonthFigures: vi.fn(),
}));
vi.mock("@/services/reconciliations", () => ({
  getReconciliation: vi.fn(() => Promise.resolve(null)),
  getReconciliationStatus: vi.fn(() =>
    Promise.resolve({ hasEnded: false, reconciliation: null }),
  ),
  patchReconciliation: vi.fn(),
}));

/** Saves a patch as the server does: the values, and the day of a balance. */
function save(patch: ReconciliationPatch) {
  const { accountBalances = {}, paidBillPayments = {} } = patch;
  for (const [id, amount] of Object.entries(accountBalances)) {
    if (amount === null) continue;
    db.record = {
      ...db.record,
      accountBalances: { ...db.record.accountBalances, [id]: amount },
      accountBalancesEnteredOn: {
        ...db.record.accountBalancesEnteredOn,
        [id]: patch.valuesDate ?? todayCalendarDay(),
      },
    };
  }
  for (const [id, mark] of Object.entries(paidBillPayments)) {
    db.record = {
      ...db.record,
      paidBillPayments: {
        ...db.record.paidBillPayments,
        [id]: mark ?? undefined,
      },
    };
  }
}

const rent = makeBillPayment({
  amount: 1800,
  billId: "rent",
  date: "2026-12-01",
  id: "rent",
  name: "Rent",
});

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 3, 12), toFake: ["Date"] });
  // Entered on the 3rd, before Rent, due on the 1st, had cleared.
  db.record = {
    accountBalances: { a1: 5000 },
    accountBalancesEnteredOn: { a1: "2026-12-03" },
  };
  vi.mocked(patchReconciliation).mockImplementation((_month, patch) => {
    save(patch);
    return Promise.resolve(new Date());
  });
  vi.mocked(getLedgerMonthFigures).mockResolvedValue({
    billPayments: [rent],
    ledgers: [],
    nearbyBillPayments: [],
    scheduledCash: {},
    scheduledDeposits: 0,
    scheduledToInvest: 0,
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

const paidCheckbox = () =>
  screen.findByRole<HTMLInputElement>("checkbox", {
    name: COPY.paidAriaLabel({ day: "Dec 1", name: "Rent" }),
  });
const isPaid = async () => (await paidCheckbox()).checked;

async function togglePaid() {
  const calls = vi.mocked(patchReconciliation).mock.calls.length;
  fireEvent.click(await paidCheckbox());
  await waitFor(() => {
    expect(vi.mocked(patchReconciliation).mock.calls.length).toBe(calls + 1);
  });
}

async function enterBalance(value: string) {
  const calls = vi.mocked(patchReconciliation).mock.calls.length;
  await paidCheckbox();
  enterChecking(value);
  fireEvent.blur(checkingInput());
  await waitFor(() => {
    expect(vi.mocked(patchReconciliation).mock.calls.length).toBe(calls + 1);
  });
}

async function confirmBalance() {
  await paidCheckbox();
  fireEvent.click(
    screen.getByRole("button", {
      name: RECONCILE_BALANCE_INPUTS_COPY.stillCorrectAriaLabel({
        name: "Checking",
      }),
    }),
  );
}

/** Opens the page afresh on `day` of December, from what is stored. */
function openOn(day: number) {
  cleanup();
  vi.setSystemTime(new Date(2026, 11, day, 12));
  renderPage("2026-12");
}

describe("Rent that clears after the balance was entered (#1352)", () => {
  it("is held once unchecked, through another entry the same day", async () => {
    openOn(3);
    expect(await isPaid()).toBe(true);
    await togglePaid();
    expect(await isPaid()).toBe(false);
    await enterBalance("4900");
    expect(await isPaid()).toBe(false);
    openOn(4);
    expect(await isPaid()).toBe(false);
  });

  it("shows as paid again once the balance is entered on a later day", async () => {
    openOn(3);
    await togglePaid();
    openOn(6);
    expect(await isPaid()).toBe(false);
    await enterBalance("3200");
    expect(await isPaid()).toBe(true);
    openOn(6);
    expect(await isPaid()).toBe(true);
  });

  it("shows as paid again after Still correct today, and can be unchecked again", async () => {
    openOn(3);
    await togglePaid();
    openOn(6);
    await confirmBalance();
    await waitFor(async () => {
      expect(await isPaid()).toBe(true);
    });
    await togglePaid();
    expect(await isPaid()).toBe(false);
    openOn(7);
    expect(await isPaid()).toBe(false);
  });
});

describe("Rent marked Paid after the balance was entered (#1384)", () => {
  beforeEach(() => {
    db.record = {
      accountBalances: { a1: 5000 },
      accountBalancesEnteredOn: { a1: "2026-12-01" },
    };
    // The Ledger held $5,000, and its figures already count Rent as paid.
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [rent],
      ledgers: [
        {
          cashBalance: 3200,
          cashCap: undefined,
          investmentBalance: 0,
          ledgerId: "home",
          ledgerName: "Home",
          monthlyInvestmentTarget: 0,
        },
      ],
      nearbyBillPayments: [],
      scheduledCash: {},
      scheduledDeposits: 0,
      scheduledToInvest: 0,
    });
  });

  const outdated = () =>
    screen.queryByText(
      RECONCILE_BALANCE_INPUTS_COPY.outdatedHint({ amount: "$1,800.00" }),
    );
  const unallocated = () =>
    screen
      .getByText(RESULTS_COPY.unallocatedCash)
      .closest("div")
      ?.parentElement?.textContent.match(/\$[\d,.]+$/)?.[0];

  it("keeps $0 unallocated before and after the new balance", async () => {
    openOn(10);
    await togglePaid();
    expect(await isPaid()).toBe(true);
    expect([unallocated(), outdated() !== null]).toEqual(["$0.00", true]);
    openOn(12);
    expect(await isPaid()).toBe(true);
    expect([unallocated(), outdated() !== null]).toEqual(["$0.00", true]);
    await enterBalance("3200");
    expect([unallocated(), outdated()]).toEqual(["$0.00", null]);
  });

  it("frees the cash on Still correct today", async () => {
    openOn(10);
    await togglePaid();
    await confirmBalance();
    await waitFor(() => {
      expect([unallocated(), outdated()]).toEqual(["$1,800.00", null]);
    });
  });

  it("needs no extra step for a balance entered that day", async () => {
    openOn(1);
    await togglePaid();
    expect([unallocated(), outdated()]).toEqual(["$1,800.00", null]);
  });

  it("is as it was once unchecked before the balance is updated", async () => {
    openOn(10);
    await togglePaid();
    await togglePaid();
    expect(await isPaid()).toBe(false);
    expect([unallocated(), outdated()]).toEqual(["$0.00", null]);
  });

  it("is held when a payment its date counts as paid is unchecked and checked again", async () => {
    db.record = {
      accountBalances: { a1: 5000 },
      accountBalancesEnteredOn: { a1: "2026-12-03" },
    };
    openOn(10);
    expect(await isPaid()).toBe(true);
    await togglePaid();
    await togglePaid();
    expect(await isPaid()).toBe(true);
    expect([unallocated(), outdated() !== null]).toEqual(["$0.00", true]);
  });
});
