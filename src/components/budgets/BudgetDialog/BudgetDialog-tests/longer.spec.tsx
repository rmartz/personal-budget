import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADVANCED_SECTION_COPY } from "@/components/advanced-section/AdvancedSection";
import {
  BUDGET_DIALOG_COPY as COPY,
  BudgetDialog,
} from "@/components/budgets/BudgetDialog";
import type { LongerRepeat } from "@/lib/budgets/budget-repeat";

afterEach(cleanup);

function renderDialog(props: Partial<Parameters<typeof BudgetDialog>[0]> = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <BudgetDialog open onOpenChange={vi.fn()} onSubmit={onSubmit} {...props} />,
  );
  return onSubmit;
}

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

/** Fills a new Budget of $1,000 each time. */
function enter(repeat: LongerRepeat) {
  fill(COPY.nameLabel, "Travel");
  fill(COPY.repeatLabel, repeat);
  fill(COPY.amountLabels[repeat], "1000");
}

describe("BudgetDialog — longer than a month (#1392)", () => {
  it.each([
    ["threeMonths", 3, 333.34],
    ["sixMonths", 6, 166.67],
    ["year", 12, 83.34],
  ] as const)(
    "saves %s with the monthly amount it comes to",
    (repeat, months, monthlyAmount) => {
      const onSubmit = renderDialog();
      enter(repeat);
      press(COPY.createButton);
      expect(onSubmit).toHaveBeenCalledWith({
        longerPeriod: { amount: 1000, months },
        monthlyAmount,
        name: "Travel",
      });
    },
  );

  it("says what a yearly amount collects a month", () => {
    renderDialog();
    enter("year");
    expect(
      screen.getByText(COPY.steadyMonthly.year({ amount: "$83.34" })),
    ).toBeDefined();
  });

  it("says a new one starts with a month's amount", () => {
    renderDialog({ freeMoney: 5000 });
    enter("year");
    expect(screen.getByText(COPY.openingFunded("$83.34"))).toBeDefined();
  });

  it("has no start to choose", () => {
    renderDialog();
    enter("year");
    expect(screen.queryByText(ADVANCED_SECTION_COPY.title)).toBeNull();
  });

  it("shows the amount that was typed when edited", () => {
    renderDialog({
      budget: {
        longerPeriod: { amount: 1000, months: 12 },
        monthlyAmount: 83.34,
        name: "Travel",
      },
    });
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.amountLabels.year).value,
    ).toBe("1,000.00");
  });
});
