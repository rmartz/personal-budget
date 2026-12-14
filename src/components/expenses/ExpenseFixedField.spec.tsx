import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ExpenseFixedField } from "./ExpenseFixedField";
import { EXPENSE_FIXED_FIELD_COPY } from "./ExpenseFixedField.copy";

afterEach(cleanup);

function checkbox() {
  return screen.getByLabelText<HTMLInputElement>(
    EXPENSE_FIXED_FIELD_COPY.label,
  );
}

describe("ExpenseFixedField", () => {
  it.each([true, false])("shows whether the amount is fixed: %s", (isFixed) => {
    render(<ExpenseFixedField isFixed={isFixed} onIsFixedChange={vi.fn()} />);
    expect(checkbox().checked).toBe(isFixed);
  });

  it.each([
    ["on a card", true, EXPENSE_FIXED_FIELD_COPY.hintOnCard],
    ["not on a card", false, EXPENSE_FIXED_FIELD_COPY.hint],
  ])("explains the setting for an expense %s", (_name, isOnCard, hint) => {
    render(
      <ExpenseFixedField
        isFixed
        isOnCard={isOnCard}
        onIsFixedChange={vi.fn()}
      />,
    );
    expect(screen.getByText(hint)).toBeDefined();
  });

  it.each([true, false])("reports a change from %s", (isFixed) => {
    const onIsFixedChange = vi.fn();
    render(
      <ExpenseFixedField isFixed={isFixed} onIsFixedChange={onIsFixedChange} />,
    );
    fireEvent.click(checkbox());
    expect(onIsFixedChange).toHaveBeenCalledExactlyOnceWith(!isFixed);
  });
});
