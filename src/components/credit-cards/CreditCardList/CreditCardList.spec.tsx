import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CreditCardList,
  type CreditCardListProps,
} from "@/components/credit-cards/CreditCardList/CreditCardList";
import { CREDIT_CARD_LIST_COPY as COPY } from "@/components/credit-cards/CreditCardList/CreditCardList.copy";

afterEach(cleanup);

const rewards = { id: "rewards", name: "Rewards Card" };

function renderList(props: Partial<CreditCardListProps> = {}) {
  render(
    <CreditCardList
      cards={[rewards]}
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
