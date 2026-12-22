import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ExpenseCardField,
  type ExpenseCardFieldProps,
} from "@/components/expenses/ExpenseCardField";
import { EXPENSE_CARD_FIELD_COPY as COPY } from "@/components/expenses/ExpenseCardField.copy";

afterEach(cleanup);

function renderField(props: Partial<ExpenseCardFieldProps> = {}) {
  render(
    <ExpenseCardField
      cardId={undefined}
      cards={[{ id: "rewards", name: "Rewards Card" }]}
      onCardIdChange={vi.fn()}
      {...props}
    />,
  );
}

describe("ExpenseCardField", () => {
  it("is hidden when there are no cards", () => {
    renderField({ cards: [] });
    expect(screen.queryByLabelText(COPY.label)).toBeNull();
  });

  it("reports no card as undefined", () => {
    const onCardIdChange = vi.fn();
    renderField({ cardId: "rewards", onCardIdChange });
    fireEvent.change(screen.getByLabelText(COPY.label), {
      target: { value: "" },
    });
    expect(onCardIdChange).toHaveBeenCalledExactlyOnceWith(undefined);
  });

  it("says so when the cards haven't loaded", () => {
    renderField({ cards: undefined });
    expect(screen.getByRole("status").textContent).toBe(COPY.cardsNotLoaded);
  });
});
