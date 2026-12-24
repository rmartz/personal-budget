import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { CARD_PAYMENT_COPY } from "@/components/credit-cards/copy";
import { CREDIT_CARD_DIALOG_COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import { CREDIT_CARD_LIST_COPY } from "@/components/credit-cards/CreditCardList";
import { CreditCardSection } from "@/components/credit-cards/CreditCardSection";
import { DELETE_CREDIT_CARD_DIALOG_COPY } from "@/components/credit-cards/DeleteCreditCardDialog.copy";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  list: vi.fn(),
  remove: vi.fn(),
  update: vi.fn(),
  updateBalance: vi.fn(),
  accounts: [] as unknown[],
}));

vi.mock("@/services/credit-cards", () => ({
  createCreditCard: mocks.create,
  deleteCreditCard: mocks.remove,
  getCreditCards: mocks.list,
  updateCreditCard: mocks.update,
}));

vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => ({ loadedAccounts: mocks.accounts }),
}));
vi.mock("@/hooks/use-reconciliation-expenses", () => ({
  useReconciliationExpenses: () => ({
    error: undefined,
    isLoading: false,
    reconciliationExpenses: [
      {
        cardId: "rewards",
        id: "e1",
        name: "Streaming",
        typicalAmount: 15,
      },
      {
        id: "e2",
        name: "Rent",
        typicalAmount: 1500,
      },
    ],
  }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.accounts = [];
  mocks.list.mockResolvedValue([{ id: "rewards", name: "Rewards Card" }]);
});

afterEach(cleanup);

/** The section with its add button, which the Accounts page heading holds. */
function SectionWithAddButton() {
  const [isAdding, setIsAdding] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setIsAdding(true);
        }}
      >
        {ACCOUNTS_PAGE_COPY.addCreditCardButton}
      </button>
      <CreditCardSection
        canUpdateBalance
        onUpdateBalance={mocks.updateBalance}
        uid="uid-1"
        isAdding={isAdding}
        onAddingChange={setIsAdding}
      />
    </>
  );
}

async function renderAndClick(name: string) {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <SectionWithAddButton />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name }));
}

function enterNameAndSave(name: string) {
  fireEvent.change(screen.getByLabelText(CREDIT_CARD_DIALOG_COPY.nameLabel), {
    target: { value: name },
  });
  fireEvent.click(
    screen.getByRole("button", { name: CREDIT_CARD_DIALOG_COPY.submitButton }),
  );
}

/** The key sent with each attempt to add a card. */
function sentKeys(): unknown[] {
  return mocks.create.mock.calls.map((call: unknown[]) => call[1]);
}

describe("CreditCardSection", () => {
  it("adds a card", async () => {
    await renderAndClick(ACCOUNTS_PAGE_COPY.addCreditCardButton);
    enterNameAndSave("Store card");
    await waitFor(() => {
      expect(mocks.create).toHaveBeenCalledExactlyOnceWith(
        { createdMonth: currentReconciliationMonth(), name: "Store card" },
        expect.stringMatching(/^[-0-9A-Za-z_]{20}$/),
      );
    });
  });

  it("sends a retry of a failed add with the same key", async () => {
    mocks.create.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await renderAndClick(ACCOUNTS_PAGE_COPY.addCreditCardButton);
    enterNameAndSave("Store card");
    await screen.findByText(CREDIT_CARD_DIALOG_COPY.unclearAddError);
    fireEvent.click(
      screen.getByRole("button", { name: CREDIT_CARD_DIALOG_COPY.retryButton }),
    );
    await waitFor(() => {
      expect(mocks.create).toHaveBeenCalledTimes(2);
    });
    const [first, second] = sentKeys();
    expect(second).toBe(first);
  });

  it("reloads the cards when an add that may have been saved is cancelled", async () => {
    mocks.create.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await renderAndClick(ACCOUNTS_PAGE_COPY.addCreditCardButton);
    enterNameAndSave("Store card");
    await screen.findByText(CREDIT_CARD_DIALOG_COPY.unclearAddError);
    // Let the refetch after the failed add finish first.
    await waitFor(() => {
      expect(mocks.list).toHaveBeenCalledTimes(2);
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: CREDIT_CARD_DIALOG_COPY.cancelButton,
      }),
    );
    await waitFor(() => {
      expect(mocks.list).toHaveBeenCalledTimes(3);
    });
  });

  it("gives the next card a new key", async () => {
    await renderAndClick(ACCOUNTS_PAGE_COPY.addCreditCardButton);
    enterNameAndSave("Store card");
    await waitFor(() => {
      expect(mocks.create).toHaveBeenCalledTimes(1);
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: ACCOUNTS_PAGE_COPY.addCreditCardButton,
      }),
    );
    enterNameAndSave("Fuel card");
    await waitFor(() => {
      expect(mocks.create).toHaveBeenCalledTimes(2);
    });
    const [first, second] = sentKeys();
    expect(second).not.toBe(first);
  });

  it("renames the chosen card", async () => {
    await renderAndClick(CREDIT_CARD_LIST_COPY.editAriaLabel("Rewards Card"));
    enterNameAndSave("Travel card");
    await waitFor(() => {
      expect(mocks.update).toHaveBeenCalledExactlyOnceWith("rewards", {
        name: "Travel card",
      });
    });
  });

  it("lists only the card's own expenses before deleting it", async () => {
    await renderAndClick(CREDIT_CARD_LIST_COPY.deleteAriaLabel("Rewards Card"));
    const dialog = screen.getByRole("dialog");
    expect(
      [...dialog.querySelectorAll("li")].map((item) => item.textContent),
    ).toEqual(["Streaming"]);
  });

  it("deletes the chosen card once confirmed", async () => {
    await renderAndClick(CREDIT_CARD_LIST_COPY.deleteAriaLabel("Rewards Card"));
    fireEvent.click(
      screen.getByRole("button", {
        name: DELETE_CREDIT_CARD_DIALOG_COPY.confirmButton,
      }),
    );
    await waitFor(() => {
      expect(mocks.remove).toHaveBeenCalledExactlyOnceWith("rewards");
    });
  });

  it("passes the chosen card to Update balance", async () => {
    await renderAndClick(
      CREDIT_CARD_LIST_COPY.balanceActionAriaLabel({
        isRecorded: false,
        name: "Rewards Card",
      }),
    );
    expect(mocks.updateBalance).toHaveBeenCalledExactlyOnceWith({
      id: "rewards",
      name: "Rewards Card",
    });
  });
});

describe("CreditCardSection — card rows", () => {
  function renderSection() {
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <CreditCardSection
          balances={{
            rewards: {
              statementBalance: {
                amount: 480,
                month: currentReconciliationMonth(),
              },
            },
          }}
          onUpdateBalance={mocks.updateBalance}
          uid="uid-1"
          isAdding={false}
          onAddingChange={vi.fn()}
        />
      </QueryClientProvider>,
    );
  }

  it("shows each card's latest balance", async () => {
    renderSection();
    expect(
      await screen.findByText(
        CREDIT_CARD_LIST_COPY.statementFigure({ amount: "$480.00" }),
      ),
    ).toBeDefined();
  });

  it("says how each card is paid", async () => {
    mocks.accounts = [
      { id: "pursue", name: "Pursue Checking", tier: "short-term" },
      { id: "thrift", name: "Thrift Checking", tier: "short-term" },
    ];
    renderSection();
    expect(
      await screen.findByText(
        CARD_PAYMENT_COPY.primaryPayment({
          account: undefined,
          dueDay: undefined,
        }),
      ),
    ).toBeDefined();
  });
});
