import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ExpensePaidFromField,
  type ExpensePaidFromFieldProps,
} from "@/components/expenses/ExpensePaidFromField";
import { EXPENSE_PAID_FROM_FIELD_COPY as COPY } from "@/components/expenses/ExpensePaidFromField/ExpensePaidFromField.copy";

afterEach(cleanup);

function renderField(props: Partial<ExpensePaidFromFieldProps> = {}) {
  render(
    <ExpensePaidFromField
      cardId={undefined}
      cards={[{ id: "rewards", name: "Rewards Card" }]}
      onCardIdChange={vi.fn()}
      {...props}
    />,
  );
}

function optionLabels(): (string | null)[] {
  return screen.getAllByRole("option").map((option) => option.textContent);
}

function choose(value: string) {
  fireEvent.change(screen.getByLabelText(COPY.label), { target: { value } });
}

describe("ExpensePaidFromField", () => {
  it("offers cash, then each card", () => {
    renderField();
    expect(optionLabels()).toEqual([COPY.cash, "Rewards Card"]);
  });

  it("is hidden when there are no cards to choose", () => {
    renderField({ cards: [] });
    expect(screen.queryByLabelText(COPY.label)).toBeNull();
  });

  it("reports cash as no card", () => {
    const onCardIdChange = vi.fn();
    renderField({ cardId: "rewards", onCardIdChange });
    choose("");
    expect(onCardIdChange).toHaveBeenCalledExactlyOnceWith(undefined);
  });

  it("reports the chosen card", () => {
    const onCardIdChange = vi.fn();
    renderField({ onCardIdChange });
    choose("rewards");
    expect(onCardIdChange).toHaveBeenCalledExactlyOnceWith("rewards");
  });

  it.each([
    ["shows", "rewards", 1],
    ["hides", undefined, 0],
  ])("%s the card hint for card %s", (_name, cardId, count) => {
    renderField({ cardId });
    expect(screen.queryAllByText(COPY.cardHint)).toHaveLength(count);
  });

  it("says so when the cards haven't loaded", () => {
    renderField({ cards: undefined });
    expect(screen.getByRole("status").textContent).toBe(COPY.cardsNotLoaded);
  });
});
