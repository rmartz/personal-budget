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
import { DELETE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/DeleteAccountDialog/DeleteAccountDialog.copy";
import { EDIT_ACCOUNT_DIALOG_COPY } from "@/components/accounts/EditAccountDialog";
import { PRIMARY_ACCOUNT_LINE_COPY } from "@/components/accounts/PrimaryAccountLine";
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import { CREDIT_CARD_LIST_COPY } from "@/components/credit-cards/CreditCardList";
import type { CreditCardSectionProps } from "@/components/credit-cards/CreditCardSection";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { MONTH_BALANCE_DIALOG_COPY } from "@/components/month-balance/MonthBalanceDialog/MonthBalanceDialog.copy";
import type * as AccountBalancesHook from "@/hooks/use-account-balances";
import { todayCalendarDay } from "@/lib/dates";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
import { makeReconciliation } from "@/lib/reconciliation/fixtures";

const mocks = vi.hoisted(() => ({
  balances: vi.fn(),
  cardSectionBalances: vi.fn(),
  patch: vi.fn(),
  stored: vi.fn(),
  create: vi.fn(),
  remove: vi.fn(),
  setPrimary: vi.fn(),
  update: vi.fn(),
}));

// Has its own spec and loads its own data; this stands in for a card row's
// Update balance, whose dialog the page owns, and records the card balances
// the page hands it.
vi.mock("@/components/credit-cards/CreditCardSection", () => ({
  CreditCardSection: ({
    balances,
    onUpdateBalance,
  }: Pick<CreditCardSectionProps, "balances" | "onUpdateBalance">) => {
    mocks.cardSectionBalances(balances);
    return (
      <button
        type="button"
        onClick={() => {
          onUpdateBalance({ id: "c1", name: "Rewards Card" });
        }}
      >
        {CREDIT_CARD_LIST_COPY.balanceActionAriaLabel({
          isRecorded: true,
          name: "Rewards Card",
        })}
      </button>
    );
  },
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));

vi.mock("@/hooks/use-account-balances", async (importOriginal) => ({
  ...(await importOriginal<typeof AccountBalancesHook>()),
  useAccountBalances: mocks.balances,
}));

vi.mock("@/hooks/use-stored-reconciliation", () => ({
  useStoredReconciliation: mocks.stored,
}));

vi.mock("@/services/reconciliations", () => ({
  patchReconciliation: mocks.patch,
}));

vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => ({
    error: undefined,
    isLoading: false,
    reconciliationAccounts: [
      { id: "a1", name: "Checking", targetFloat: 2000, tier: "short-term" },
      { id: "a2", name: "Rearguard Money Market", tier: "long-term" },
      { id: "a3", name: "Thrift Checking", tier: "short-term" },
    ],
  }),
}));

vi.mock("@/hooks/use-bills", () => ({
  useBills: () => ({
    loadedPaidFrom: [{ id: "rent", name: "Rent", payingAccountId: "a2" }],
  }),
}));

vi.mock("@/hooks/use-credit-cards", () => ({
  useCreditCards: () => ({
    loadedCards: [{ id: "c1", name: "Rewards Card" }],
  }),
}));

vi.mock("@/hooks/use-primary-account", () => ({
  usePrimaryAccount: () => ({
    chosenPrimaryAccountId: undefined,
    primary: { accountId: "a1", inferred: true },
  }),
}));

vi.mock("@/services/user-settings", () => ({
  setPrimaryAccount: mocks.setPrimary,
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
    data: makeReconciliation({
      accountBalances: { a1: 1500 },
      cardBalances: { c1: { statementBalance: 480, totalBalance: 730 } },
    }),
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
        startingBalance: {
          amount: 1250.5,
          enteredOn: todayCalendarDay(),
          month: "2026-11",
        },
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
      expect(mocks.update).toHaveBeenCalledExactlyOnceWith("a1", {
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
      expect(mocks.remove).toHaveBeenCalledExactlyOnceWith("a2");
    });
  });

  it("pins the Primary account Reconcile picked (#1212)", () => {
    mocks.setPrimary.mockResolvedValue(undefined);
    renderPage();
    clickButton(PRIMARY_ACCOUNT_LINE_COPY.pinAriaLabel({ name: "Checking" }));
    expect(mocks.setPrimary).toHaveBeenCalledExactlyOnceWith("uid-1", "a1");
  });

  it("lists what an account pays before it is deleted", () => {
    renderPage();
    clickButton(ACCOUNTS_PAGE_COPY.deleteAriaLabel("Rearguard Money Market"));
    expect(
      screen.getAllByRole("listitem").map(({ textContent }) => textContent),
    ).toEqual(["Rent"]);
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

describe("AccountsPage — card balances", () => {
  it("hands the card rows their latest balances", () => {
    const cardBalances = {
      c1: { statementBalance: { amount: 480, month: "2026-11" } },
    };
    mocks.balances.mockReturnValue({
      balances: {},
      cardBalances,
      error: undefined,
    });
    renderPage();
    expect(mocks.cardSectionBalances).toHaveBeenLastCalledWith(cardBalances);
  });

  it("tells the card rows when the balances fail to load", () => {
    mocks.balances.mockReturnValue({
      balances: undefined,
      cardBalances: undefined,
      error: new Error("network"),
    });
    renderPage();
    expect(mocks.cardSectionBalances).toHaveBeenLastCalledWith("unavailable");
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
  function updateCheckingTo(value: string) {
    clickButton(
      ACCOUNTS_PAGE_COPY.balanceActionAriaLabel({
        isRecorded: true,
        name: "Checking",
      }),
    );
    fill(ACCOUNTS_PAGE_COPY.balanceLabel, value);
    clickButton(MONTH_BALANCE_DIALOG_COPY.saveButton);
  }

  it("replaces this month's balance through Reconcile's write", async () => {
    mocks.patch.mockResolvedValue(new Date());
    renderPage();
    updateCheckingTo("1625.5");
    await waitFor(() => {
      expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(
        expect.stringMatching(/^\d{4}-\d{2}$/),
        { accountBalances: { a1: 1625.5 } },
      );
    });
  });

  it("saves the balance it already had as entered again (#1352)", async () => {
    mocks.patch.mockResolvedValue(new Date());
    renderPage();
    updateCheckingTo("1500");
    await waitFor(() => {
      expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
        accountBalances: { a1: 1500 },
      });
    });
  });

  it("never sends a blank balance", () => {
    renderPage();
    updateCheckingTo("");
    expect(screen.getByRole("alert").textContent).toBe(
      FORM_ERRORS_COPY.requiredField({
        field: ACCOUNTS_PAGE_COPY.balanceLabel,
      }),
    );
    expect(mocks.patch).not.toHaveBeenCalled();
  });

  it("waits for this month's balances before it opens", () => {
    mocks.stored.mockReturnValue({ data: undefined });
    renderPage();
    expect(
      screen
        .getByRole("button", {
          name: ACCOUNTS_PAGE_COPY.balanceActionAriaLabel({
            isRecorded: false,
            name: "Checking",
          }),
        })
        .hasAttribute("disabled"),
    ).toBe(true);
  });
});

describe("AccountsPage — updating a card's balances", () => {
  it("sends only the card balance that changed", async () => {
    mocks.patch.mockResolvedValue(new Date());
    renderPage();
    clickButton(
      CREDIT_CARD_LIST_COPY.balanceActionAriaLabel({
        isRecorded: true,
        name: "Rewards Card",
      }),
    );
    fill(CREDIT_CARD_LIST_COPY.totalBalanceLabel, "755");
    clickButton(MONTH_BALANCE_DIALOG_COPY.saveButton);
    await waitFor(() => {
      expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
        cardBalances: { c1: { totalBalance: 755 } },
      });
    });
  });

  it("refreshes the card rows' latest balances once saved", async () => {
    mocks.patch.mockResolvedValue(new Date());
    const queryClient = renderPage();
    const queryKey = ["account-balances", "uid-1"];
    queryClient.setQueryData(queryKey, { balances: {}, cardBalances: {} });
    clickButton(
      CREDIT_CARD_LIST_COPY.balanceActionAriaLabel({
        isRecorded: true,
        name: "Rewards Card",
      }),
    );
    fill(CREDIT_CARD_LIST_COPY.totalBalanceLabel, "755");
    clickButton(MONTH_BALANCE_DIALOG_COPY.saveButton);
    await waitFor(() => {
      expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
    });
  });

  it("lets the total be blanked, to count as the statement balance", async () => {
    mocks.patch.mockResolvedValue(new Date());
    renderPage();
    clickButton(
      CREDIT_CARD_LIST_COPY.balanceActionAriaLabel({
        isRecorded: true,
        name: "Rewards Card",
      }),
    );
    fill(CREDIT_CARD_LIST_COPY.totalBalanceLabel, "");
    clickButton(MONTH_BALANCE_DIALOG_COPY.saveButton);
    await waitFor(() => {
      expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
        cardBalances: { c1: { totalBalance: null } },
      });
    });
  });

  it("clears a statement balance that is blanked", async () => {
    mocks.patch.mockResolvedValue(new Date());
    renderPage();
    clickButton(
      CREDIT_CARD_LIST_COPY.balanceActionAriaLabel({
        isRecorded: true,
        name: "Rewards Card",
      }),
    );
    fill(optionalLabelText(CREDIT_CARD_LIST_COPY.statementBalanceLabel), "");
    clickButton(MONTH_BALANCE_DIALOG_COPY.saveButton);
    await waitFor(() => {
      expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
        cardBalances: { c1: { statementBalance: null } },
      });
    });
  });

  it("opens blank, and says so, when this month's balances can't load", () => {
    mocks.stored.mockReturnValue({ data: undefined, error: new Error("x") });
    renderPage();
    clickButton(
      CREDIT_CARD_LIST_COPY.balanceActionAriaLabel({
        isRecorded: true,
        name: "Rewards Card",
      }),
    );
    expect(
      screen.getByText(MONTH_BALANCE_DIALOG_COPY.loadFailedNote),
    ).toBeDefined();
  });
});
