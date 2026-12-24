import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { CARD_PAYMENT_COPY } from "@/components/credit-cards/copy";
import {
  CreditCardList,
  type CreditCardListProps,
} from "@/components/credit-cards/CreditCardList/CreditCardList";
import { CREDIT_CARD_LIST_COPY as COPY } from "@/components/credit-cards/CreditCardList/CreditCardList.copy";
import {
  HIDDEN_ON_TOUCH_SCREENS,
  SWIPE_REVEAL_COPY,
} from "@/components/swipe-reveal/SwipeReveal";
import { getSwipeAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/get-swipe-action";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

afterEach(cleanup);

const rewards = { id: "rewards", name: "Rewards Card" };
// What every payment line starts with, whoever pays.
const PAID_FROM = CARD_PAYMENT_COPY.payment({
  account: "",
  dueDay: undefined,
}).trim();

function renderList(props: Partial<CreditCardListProps> = {}) {
  render(
    <CreditCardList
      cards={[rewards]}
      currentMonth="2026-12"
      onDeleteCard={vi.fn()}
      onEditCard={vi.fn()}
      onUpdateBalance={vi.fn()}
      {...props}
    />,
  );
}

describe("CreditCardList", () => {
  it("lists the cards", () => {
    renderList();
    expect(screen.getByRole("listitem").textContent).toContain("Rewards Card");
  });

  it("shows the empty state when there are no cards", () => {
    renderList({ cards: [] });
    expect(screen.getByText(COPY.emptyState)).toBeDefined();
  });

  it("does not show the empty state while loading", () => {
    renderList({ cards: [], isLoading: true });
    expect(screen.queryByText(COPY.emptyState)).toBeNull();
  });

  it("shows an error when the cards failed to load", () => {
    renderList({ cards: [], hasError: true });
    expect(screen.getByRole("alert").textContent).toBe(COPY.loadError);
  });

  it("calls onEditCard with the row's card", () => {
    const onEditCard = vi.fn();
    renderList({ onEditCard });
    fireEvent.click(
      screen.getByRole("button", { name: COPY.editAriaLabel("Rewards Card") }),
    );
    expect(onEditCard).toHaveBeenCalledExactlyOnceWith(rewards);
  });

  it("calls onUpdateBalance with the row's card", () => {
    const onUpdateBalance = vi.fn();
    renderList({ canUpdateBalance: true, onUpdateBalance });
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.balanceActionAriaLabel({
          isRecorded: false,
          name: "Rewards Card",
        }),
      }),
    );
    expect(onUpdateBalance).toHaveBeenCalledExactlyOnceWith(rewards);
  });

  it("disables Update balance until this month's balances are loaded", () => {
    renderList();
    expect(
      screen
        .getByRole("button", {
          name: COPY.balanceActionAriaLabel({
            isRecorded: false,
            name: "Rewards Card",
          }),
        })
        .hasAttribute("disabled"),
    ).toBe(true);
  });

  it("offers to update a card with a balance recorded this month", () => {
    renderList({ recordedCardIds: new Set(["rewards"]) });
    expect(
      screen.getByRole("button", {
        name: COPY.balanceActionAriaLabel({
          isRecorded: true,
          name: "Rewards Card",
        }),
      }).textContent,
    ).toBe(COPY.balanceActionButton({ isRecorded: true }));
  });

  it("calls onDeleteCard with the row's card", () => {
    const onDeleteCard = vi.fn();
    renderList({ onDeleteCard });
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.deleteAriaLabel("Rewards Card"),
      }),
    );
    expect(onDeleteCard).toHaveBeenCalledExactlyOnceWith(rewards);
  });
});

describe("CreditCardList — figures and payment", () => {
  const checking = {
    id: "checking",
    name: "Pursue Checking",
    tier: ReconciliationAccountTier.ShortTerm,
  };

  it("shows the card's latest statement balance", () => {
    renderList({
      balances: {
        rewards: { statementBalance: { amount: 640, month: "2026-12" } },
      },
    });
    expect(
      screen.getByText(COPY.statementFigure({ amount: "$640.00" })),
    ).toBeDefined();
  });

  it("notes a statement balance from the previous month", () => {
    renderList({
      balances: {
        rewards: { statementBalance: { amount: 640, month: "2026-11" } },
      },
    });
    expect(screen.getByRole("listitem").textContent).toContain(
      ACCOUNTS_PAGE_COPY.recentBalanceNote,
    );
  });

  it("names the account that pays the card, and when", () => {
    renderList({
      accounts: [checking],
      cards: [{ ...rewards, dueDay: 15, payingAccountId: "checking" }],
    });
    expect(
      screen.getByText(
        CARD_PAYMENT_COPY.payment({ account: "Pursue Checking", dueDay: 15 }),
      ),
    ).toBeDefined();
  });

  it("leaves the payment out until the accounts load", () => {
    renderList({
      cards: [{ ...rewards, dueDay: 15, payingAccountId: "checking" }],
    });
    const text = screen.getByRole("listitem").textContent;
    expect(text).not.toContain(PAID_FROM);
    expect(text).not.toContain(CARD_PAYMENT_COPY.dueOnly({ dueDay: 15 }));
  });

  it("names the only Everyday account as the Primary when none is chosen", () => {
    renderList({ accounts: [checking] });
    expect(
      screen.getByText(
        CARD_PAYMENT_COPY.primaryPayment({
          account: "Pursue Checking",
          dueDay: undefined,
        }),
      ),
    ).toBeDefined();
  });

  it("leaves the payment out with no Everyday account", () => {
    renderList({
      accounts: [{ ...checking, tier: ReconciliationAccountTier.Reserve }],
    });
    expect(screen.getByRole("listitem").textContent).not.toContain(PAID_FROM);
  });

  it("shows only the due day with no Everyday account", () => {
    renderList({
      accounts: [{ ...checking, tier: ReconciliationAccountTier.Reserve }],
      cards: [{ ...rewards, dueDay: 15 }],
    });
    expect(
      screen.getByText(CARD_PAYMENT_COPY.dueOnly({ dueDay: 15 })),
    ).toBeDefined();
  });
});

describe("CreditCardList — row actions on touch screens", () => {
  it("hides Edit and Delete on touch screens, which swipe instead", () => {
    renderList();
    expect(
      screen.getByRole("button", { name: COPY.editAriaLabel(rewards.name) })
        .className,
    ).toContain(HIDDEN_ON_TOUCH_SCREENS);
    expect(
      screen.getByRole("button", { name: COPY.deleteAriaLabel(rewards.name) })
        .className,
    ).toContain(HIDDEN_ON_TOUCH_SCREENS);
  });

  it("keeps Update balance on the row", () => {
    renderList();
    expect(
      screen.getByRole("button", {
        name: COPY.balanceActionAriaLabel({
          isRecorded: false,
          name: rewards.name,
        }),
      }).className,
    ).not.toContain(HIDDEN_ON_TOUCH_SCREENS);
  });

  it("edits the card from the swipe's Edit", () => {
    const onEditCard = vi.fn();
    renderList({ onEditCard });
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.editAction));
    expect(onEditCard).toHaveBeenCalledWith(rewards);
  });

  it("deletes the card from the swipe's Delete", () => {
    const onDeleteCard = vi.fn();
    renderList({ onDeleteCard });
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.deleteAction));
    expect(onDeleteCard).toHaveBeenCalledWith(rewards);
  });
});
