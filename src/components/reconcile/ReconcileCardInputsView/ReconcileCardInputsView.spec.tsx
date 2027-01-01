import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CARD_PAYMENT_COPY } from "@/components/credit-cards/copy";
import { CURRENCY_INPUT_COPY } from "@/components/currency-input/CurrencyInput/CurrencyInput.copy";
import {
  RECONCILE_CARD_INPUTS_VIEW_COPY as COPY,
  ReconcileCardInputsView,
} from "@/components/reconcile/ReconcileCardInputsView";
import { RECONCILE_PAST_MONTH_HINT_VIEW_COPY } from "@/components/reconcile/ReconcilePastMonthHintView.copy";

afterEach(cleanup);

function renderView(onCardBalancesChange = vi.fn()) {
  render(
    <ReconcileCardInputsView
      cardBalances={{ rewards: { statementBalance: 500 } }}
      cards={[{ id: "rewards", name: "Rewards Card" }]}
      onCardBalancesChange={onCardBalancesChange}
    />,
  );
  return onCardBalancesChange;
}

describe("ReconcileCardInputsView", () => {
  it("shows a $ beside the balance input", () => {
    renderView();
    expect(
      screen.getByLabelText(COPY.totalBalanceAriaLabel("Rewards Card"))
        .parentElement?.textContent,
    ).toContain(CURRENCY_INPUT_COPY.prefix);
  });

  it("explains how the balances count", () => {
    renderView();
    expect(screen.getByText(COPY.hint)).toBeDefined();
  });

  it("shows the entered balance", () => {
    renderView();
    expect(
      screen.getByLabelText<HTMLInputElement>(
        COPY.statementBalanceAriaLabel("Rewards Card"),
      ).value,
    ).toBe("500.00");
  });

  it("keeps the other balance when one is entered", () => {
    const onCardBalancesChange = renderView();
    fireEvent.change(
      screen.getByLabelText(COPY.totalBalanceAriaLabel("Rewards Card")),
      { target: { value: "720.5" } },
    );
    expect(onCardBalancesChange).toHaveBeenCalledExactlyOnceWith("rewards", {
      statementBalance: 500,
      totalBalance: 720.5,
    });
  });

  it("reports a cleared balance as undefined", () => {
    const onCardBalancesChange = renderView();
    fireEvent.change(
      screen.getByLabelText(COPY.statementBalanceAriaLabel("Rewards Card")),
      { target: { value: "" } },
    );
    expect(onCardBalancesChange).toHaveBeenCalledExactlyOnceWith("rewards", {
      statementBalance: undefined,
    });
  });

  it("shows a blank total as the statement balance", () => {
    renderView();
    expect(
      screen.getByLabelText<HTMLInputElement>(
        COPY.totalBalanceAriaLabel("Rewards Card"),
      ).placeholder,
    ).toBe("500.00");
  });

  it("marks a blank total as assumed", () => {
    renderView();
    expect(screen.getByText(COPY.assumedTotalMarker)).toBeDefined();
  });

  it("leaves a total blank while the statement is blank too", () => {
    render(
      <ReconcileCardInputsView
        cardBalances={{}}
        cards={[{ id: "rewards", name: "Rewards Card" }]}
        onCardBalancesChange={vi.fn()}
      />,
    );
    expect(
      screen.getByLabelText<HTMLInputElement>(
        COPY.totalBalanceAriaLabel("Rewards Card"),
      ).placeholder,
    ).toBe("");
  });

  it("does not mark an entered total", () => {
    render(
      <ReconcileCardInputsView
        cardBalances={{ rewards: { statementBalance: 500, totalBalance: 700 } }}
        cards={[{ id: "rewards", name: "Rewards Card" }]}
        onCardBalancesChange={vi.fn()}
      />,
    );
    expect(screen.queryByText(COPY.assumedTotalMarker)).toBeNull();
  });

  it("steps a balance by a cent", () => {
    const onCardBalancesChange = renderView();
    fireEvent.keyDown(
      screen.getByLabelText(COPY.statementBalanceAriaLabel("Rewards Card")),
      { key: "ArrowUp" },
    );
    expect(onCardBalancesChange).toHaveBeenCalledExactlyOnceWith("rewards", {
      statementBalance: 500.01,
    });
  });

  it("hints last month's statement balance beside the statement", () => {
    render(
      <ReconcileCardInputsView
        cardBalances={{}}
        cards={[{ id: "rewards", name: "Rewards Card" }]}
        onCardBalancesChange={vi.fn()}
        pastStatementBalances={{ rewards: 410 }}
      />,
    );
    expect(
      screen
        .getByLabelText(COPY.statementBalanceAriaLabel("Rewards Card"))
        .getAttribute("aria-describedby")
        ?.split(" ")
        .map((id) => document.getElementById(id)?.textContent),
    ).toContain(RECONCILE_PAST_MONTH_HINT_VIEW_COPY.pastMonth("$410.00"));
  });

  it("hints only the statement balance, not the total", () => {
    render(
      <ReconcileCardInputsView
        cardBalances={{}}
        cards={[{ id: "rewards", name: "Rewards Card" }]}
        onCardBalancesChange={vi.fn()}
        pastStatementBalances={{ rewards: 410 }}
      />,
    );
    expect(
      screen.getAllByText(
        RECONCILE_PAST_MONTH_HINT_VIEW_COPY.pastMonth("$410.00"),
      ),
    ).toHaveLength(1);
  });
});

describe("ReconcileCardInputsView — payment", () => {
  const payment = {
    accountId: "checking",
    accountName: "Pursue Checking",
    amount: 0,
    cardId: "rewards",
    chosen: true,
    primaryKnown: false,
    name: "Rewards Card",
  };

  function renderPayment(chosen: boolean, primaryKnown = true) {
    render(
      <ReconcileCardInputsView
        cardBalances={{}}
        cardPayments={[{ ...payment, chosen, dueDay: 22, primaryKnown }]}
        cards={[{ id: "rewards", name: "Rewards Card" }]}
        onCardBalancesChange={vi.fn()}
      />,
    );
  }

  it("names the account that pays the card, and when", () => {
    renderPayment(true);
    expect(
      screen.getByText(
        CARD_PAYMENT_COPY.payment({ account: "Pursue Checking", dueDay: 22 }),
      ),
    ).toBeDefined();
  });

  it("marks a payer Reconcile picked for a card that names none", () => {
    renderPayment(false);
    expect(screen.getByRole("listitem").textContent).toContain(
      CARD_PAYMENT_COPY.pickedPayerHint,
    );
  });

  it("names the Primary account that pays a card that names none", () => {
    renderPayment(false);
    expect(
      screen.getByText(
        CARD_PAYMENT_COPY.primaryPayment({
          account: "Pursue Checking",
          dueDay: 22,
        }),
      ),
    ).toBeDefined();
  });

  it("names no account before Reconcile knows the Primary", () => {
    renderPayment(false, false);
    expect(
      screen.getByText(
        CARD_PAYMENT_COPY.primaryPayment({ account: undefined, dueDay: 22 }),
      ),
    ).toBeDefined();
  });

  it("shows no payer for a card with none listed", () => {
    renderView();
    expect(screen.getByRole("listitem").textContent).not.toContain(
      CARD_PAYMENT_COPY.payment({ account: "", dueDay: undefined }).trim(),
    );
  });

  it("shows only the due day for a card with no payer", () => {
    render(
      <ReconcileCardInputsView
        cardBalances={{}}
        cards={[{ dueDay: 15, id: "rewards", name: "Rewards Card" }]}
        onCardBalancesChange={vi.fn()}
      />,
    );
    expect(
      screen.getByText(CARD_PAYMENT_COPY.dueOnly({ dueDay: 15 })),
    ).toBeDefined();
  });
});
