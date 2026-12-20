import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BUDGET_FIELD_COPY,
  BudgetField,
  isBudgetChoiceValid,
} from "@/components/ledger-transactions/BudgetField";
import { formatCalendarDay } from "@/lib/calendar-day";

afterEach(cleanup);

const budgets = [
  { id: "eating-out", name: "Eating Out", createdAt: "2026-01-01" },
  { id: "clothes", name: "Clothes", createdAt: "2026-03-15" },
];

describe("BudgetField", () => {
  it("offers no budget first, then each budget", () => {
    render(
      <BudgetField
        budgets={budgets}
        value=""
        date="2026-03-20"
        onChange={vi.fn()}
      />,
    );
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual([
      BUDGET_FIELD_COPY.noBudget,
      "Eating Out",
      "Clothes",
    ]);
  });

  it("hands back the picked budget's id", () => {
    const onChange = vi.fn();
    render(
      <BudgetField
        budgets={budgets}
        value=""
        date="2026-03-20"
        onChange={onChange}
      />,
    );
    fireEvent.change(screen.getByLabelText(BUDGET_FIELD_COPY.label), {
      target: { value: "clothes" },
    });
    expect(onChange).toHaveBeenCalledWith("clothes");
  });

  it("says when the expense is dated before the budget began", () => {
    render(
      <BudgetField
        budgets={budgets}
        value="clothes"
        date="2026-03-01"
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole("alert").textContent).toBe(
      BUDGET_FIELD_COPY.tooEarly("Clothes", formatCalendarDay("2026-03-15")),
    );
  });
});

describe("isBudgetChoiceValid", () => {
  it("accepts no budget", () => {
    expect(isBudgetChoiceValid(budgets, "", "2020-01-01")).toBe(true);
  });

  it("refuses a budget created after the expense's date", () => {
    expect(isBudgetChoiceValid(budgets, "clothes", "2026-03-14")).toBe(false);
  });
});
