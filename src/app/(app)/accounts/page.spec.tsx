import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AccountsPage from "@/app/(app)/accounts/page";
import {
  ACCOUNTS_PAGE_COPY,
  CREATE_ACCOUNT_DIALOG_COPY,
} from "@/components/accounts/copy";
import { DELETE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/DeleteAccountDialog.copy";
import { EDIT_ACCOUNT_DIALOG_COPY } from "@/components/accounts/EditAccountDialog";
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { UPDATE_BALANCE_DIALOG_COPY } from "@/components/month-balances/UpdateBalanceDialog/UpdateBalanceDialog.copy";
import type * as AccountBalancesHook from "@/hooks/use-account-balances";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const mocks = vi.hoisted(() => ({
  balances: vi.fn(),
  create: vi.fn(),
  patch: vi.fn(),
  stored: vi.fn(),
  remove: vi.fn(),
  update: vi.fn(),
}));

// Has its own spec and loads its own data.
vi.mock("@/components/credit-cards/CreditCardSection", () => ({
  CreditCardSection: () => null,
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));

vi.mock("@/hooks/use-account-balances", async (importOriginal) => ({
  ...(await importOriginal<typeof AccountBalancesHook>()),
  useAccountBalances: mocks.balances,
}));

vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => ({
    error: undefined,
    isLoading: false,
    reconciliationAccounts: [
      { id: "a1", name: "Checking", targetFloat: 2000, tier: "short-term" },
      { id: "a2", name: "Rearguard Money Market", tier: "long-term" },
    ],
  }),
}));

vi.mock("@/hooks/use-stored-reconciliation", () => ({
  useStoredReconciliation: mocks.stored,
}));

vi.mock("@/services/reconciliations", () => ({
  patchReconciliation: mocks.patch,
}));

vi.mock("@/services/reconciliation-accounts", () => ({
  createReconciliationAccount: mocks.create,
  deleteReconciliationAccount: mocks.remove,
  updateReconciliationAccount: mocks.update,
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.balances.mockReturnValue({ balances: {}, error: undefined });
  mocks.stored.mockReturnValue({
    data: { accountBalances: { a1: 2450 } },
    isLoading: false,
  });
});

afterEach(cleanup);

const PUSH_KEY = expect.stringMatching(/^[-0-9A-Za-z_]{20}$/) as unknown;

/** The key sent with each attempt to add an account. */
function sentKeys(): unknown[] {
  return mocks.create.mock.calls.map(([body]) => (body as { id: string }).id);
}

function renderPage() {
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <AccountsPage />
    </QueryClientProvider>,
  );
  return queryClient;
}

function clickButton(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function createAccount(startingBalance: string) {
  // The dialog's submit button shares the label; the page's header button
  // comes first, since the dialog renders at the end of the body.
  const [openButton] = screen.getAllByRole("button", {
    name: ACCOUNTS_PAGE_COPY.addAccountButton,
  });
  if (!openButton) throw new Error("The Add account button was not found");
  fireEvent.click(openButton);
  fill(CREATE_ACCOUNT_DIALOG_COPY.nameLabel, "Everyday");
  fill(
    CREATE_ACCOUNT_DIALOG_COPY.typeLabel,
    ReconciliationAccountTier.ShortTerm,
  );
  fill(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label), "500");
  fill(
    optionalLabelText(CREATE_ACCOUNT_DIALOG_COPY.startingBalanceLabel),
    startingBalance,
  );
  clickButton(CREATE_ACCOUNT_DIALOG_COPY.submitButton);
}

describe("AccountsPage — creating an account", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 10, 30, 23), toFake: ["Date"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("enters the starting balance for the current local month", async () => {
    renderPage();
    createAccount("1250.5");
    await waitFor(() => {
      expect(mocks.create).toHaveBeenCalledExactlyOnceWith({
        createdMonth: "2026-11",
        id: PUSH_KEY,
        name: "Everyday",
        startingBalance: { amount: 1250.5, month: "2026-11" },
        targetFloat: 500,
        tier: ReconciliationAccountTier.ShortTerm,
      });
    });
  });

  it("sends no balance when it is left empty", async () => {
    renderPage();
    createAccount("");
    await waitFor(() => {
      expect(mocks.create).toHaveBeenCalledExactlyOnceWith({
        createdMonth: "2026-11",
        id: PUSH_KEY,
        name: "Everyday",
        targetFloat: 500,
        tier: ReconciliationAccountTier.ShortTerm,
      });
    });
  });

  it("sends a retry of a failed add with the same key", async () => {
    mocks.create.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    renderPage();
    createAccount("100");
    await screen.findByText(CREATE_ACCOUNT_DIALOG_COPY.unclearError);
    clickButton(CREATE_ACCOUNT_DIALOG_COPY.retryButton);
    await waitFor(() => {
      expect(mocks.create).toHaveBeenCalledTimes(2);
    });
    const [first, second] = sentKeys();
    expect(second).toBe(first);
  });

  it("gives the next account a new key", async () => {
    renderPage();
    createAccount("100");
    await waitFor(() => {
      expect(mocks.create).toHaveBeenCalledTimes(1);
    });
    createAccount("200");
    await waitFor(() => {
      expect(mocks.create).toHaveBeenCalledTimes(2);
    });
    const [first, second] = sentKeys();
    expect(second).not.toBe(first);
  });

  it.each([
    ["accounts", ["reconciliationAccounts", "uid-1"]],
    ["month's balances", ["reconciliation", "uid-1", "2026-11"]],
    ["latest balances", ["account-balances", "uid-1"]],
  ])("refreshes the loaded %s", async (_name, queryKey) => {
    const queryClient = renderPage();
    queryClient.setQueryData(queryKey, []);
    createAccount("100");
    await waitFor(() => {
      expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
    });
  });

  it("drops the loaded investment figures, which use the balances", async () => {
    const queryClient = renderPage();
    const reset = vi.spyOn(queryClient, "resetQueries");
    createAccount("100");
    await waitFor(() => {
      expect(reset).toHaveBeenCalledExactlyOnceWith({
        queryKey: ["investments-summary"],
      });
    });
  });
});

describe("AccountsPage", () => {
  it("saves a new type to the chosen account", async () => {
    renderPage();
    clickButton(ACCOUNTS_PAGE_COPY.editAriaLabel("Checking"));
    fireEvent.change(
      screen.getByLabelText(CREATE_ACCOUNT_DIALOG_COPY.typeLabel),
      { target: { value: ReconciliationAccountTier.Reserve } },
    );
    clickButton(EDIT_ACCOUNT_DIALOG_COPY.submitButton);
    await waitFor(() => {
      expect(mocks.update).toHaveBeenCalledExactlyOnceWith("uid-1", "a1", {
        name: "Checking",
        targetFloat: 2000,
        tier: ReconciliationAccountTier.Reserve,
      });
    });
  });

  it("deletes an account once confirmed", async () => {
    renderPage();
    clickButton(ACCOUNTS_PAGE_COPY.deleteAriaLabel("Rearguard Money Market"));
    clickButton(DELETE_ACCOUNT_DIALOG_COPY.confirmButton);
    await waitFor(() => {
      expect(mocks.remove).toHaveBeenCalledExactlyOnceWith("uid-1", "a2");
    });
  });

  it("closes the edit dialog once the changes are saved", async () => {
    renderPage();
    clickButton(ACCOUNTS_PAGE_COPY.editAriaLabel("Checking"));
    clickButton(EDIT_ACCOUNT_DIALOG_COPY.submitButton);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("closes the delete dialog once the account is deleted", async () => {
    renderPage();
    clickButton(ACCOUNTS_PAGE_COPY.deleteAriaLabel("Checking"));
    clickButton(DELETE_ACCOUNT_DIALOG_COPY.confirmButton);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("shows an error in the dialog when the delete fails", async () => {
    mocks.remove.mockRejectedValue(new Error("network"));
    renderPage();
    clickButton(ACCOUNTS_PAGE_COPY.deleteAriaLabel("Checking"));
    clickButton(DELETE_ACCOUNT_DIALOG_COPY.confirmButton);
    expect((await screen.findByRole("alert")).textContent).toBe(
      DELETE_ACCOUNT_DIALOG_COPY.deleteError,
    );
  });
});

describe("AccountsPage — balances", () => {
  it("says a balance is unavailable when the balances fail to load", () => {
    mocks.balances.mockReturnValue({
      balances: undefined,
      error: new Error("network"),
    });
    renderPage();
    expect(
      screen.getAllByText(ACCOUNTS_PAGE_COPY.balanceUnavailable, {
        exact: false,
      }).length,
    ).toBeGreaterThan(0);
  });

  it("keeps the balances it has when a refresh fails", () => {
    mocks.balances.mockReturnValue({
      balances: {},
      error: new Error("network"),
    });
    renderPage();
    expect(
      screen.getAllByText(ACCOUNTS_PAGE_COPY.noBalance, { exact: false })
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryAllByText(ACCOUNTS_PAGE_COPY.balanceUnavailable, {
        exact: false,
      }),
    ).toHaveLength(0);
  });
});

describe("AccountsPage — updating a balance", () => {
  function openBalance(name: string) {
    renderPage();
    clickButton(ACCOUNTS_PAGE_COPY.updateBalanceAriaLabel(name));
  }

  it("starts from this month's stored balance", () => {
    openBalance("Checking");
    expect(
      screen.getByLabelText<HTMLInputElement>(
        ACCOUNTS_PAGE_COPY.balanceFieldLabel,
      ).value,
    ).toBe("2,450.00");
  });

  it("saves the balance as this month's, through Reconcile's update", async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 22), toFake: ["Date"] });
    mocks.patch.mockResolvedValue(new Date());
    openBalance("Checking");
    fill(ACCOUNTS_PAGE_COPY.balanceFieldLabel, "3100");
    clickButton(UPDATE_BALANCE_DIALOG_COPY.saveButton);
    await waitFor(() => {
      expect(mocks.patch).toHaveBeenCalledWith("2026-12", {
        accountBalances: { a1: 3100 },
      });
    });
    vi.useRealTimers();
  });

  it("clears the balance when it is emptied", async () => {
    mocks.patch.mockResolvedValue(new Date());
    openBalance("Checking");
    fill(ACCOUNTS_PAGE_COPY.balanceFieldLabel, "");
    clickButton(UPDATE_BALANCE_DIALOG_COPY.saveButton);
    await waitFor(() => {
      expect(mocks.patch).toHaveBeenCalledWith(expect.any(String), {
        accountBalances: { a1: null },
      });
    });
  });
});
