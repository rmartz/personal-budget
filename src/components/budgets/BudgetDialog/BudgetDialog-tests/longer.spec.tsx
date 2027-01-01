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

/** Changes a field and leaves it, as an amount shows its cents only then. */
function fill(label: string, value: string) {
  const field = screen.getByLabelText(label);
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
}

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
});

describe("BudgetDialog — a new one longer than a month (#1392)", () => {
  it("keeps the monthly amount when its period changes", () => {
    renderDialog();
    enter("year");
    fill(COPY.repeatLabel, "threeMonths");
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.amountLabels.threeMonths)
        .value,
    ).toBe("250.00");
  });

  it("doesn't add up rounding as its period changes back and forth", () => {
    const onSubmit = renderDialog();
    enter("year");
    fill(COPY.repeatLabel, "month");
    fill(COPY.repeatLabel, "year");
    press(COPY.createButton);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ longerPeriod: { amount: 1000, months: 12 } }),
    );
  });
});

describe("BudgetDialog — editing one longer than a month (#1392)", () => {
  const yearly = {
    longerPeriod: { amount: 1000, months: 12 },
    monthlyAmount: 83.34,
    name: "Travel",
  } as const;

  const amountShown = (repeat: "month" | "week" | LongerRepeat) =>
    screen.getByLabelText<HTMLInputElement>(COPY.amountLabels[repeat]).value;

  it("shows the amount that was typed", () => {
    renderDialog({ budget: yearly });
    expect(amountShown("year")).toBe("1,000.00");
  });

  it("works out the amount for another period at the same monthly one", () => {
    renderDialog({ budget: yearly });
    fill(COPY.repeatLabel, "threeMonths");
    expect(amountShown("threeMonths")).toBe("250.00");
  });

  it("brings the typed amount back with its period", () => {
    renderDialog({ budget: yearly });
    fill(COPY.repeatLabel, "month");
    fill(COPY.repeatLabel, "year");
    expect(amountShown("year")).toBe("1,000.00");
  });

  it("asks for the amount again by the week", () => {
    renderDialog({ budget: yearly });
    fill(COPY.repeatLabel, "week");
    expect(amountShown("week")).toBe("");
  });

  it("saves one turned monthly with no longer period", () => {
    const onSubmit = renderDialog({ budget: yearly });
    fill(COPY.repeatLabel, "month");
    press(COPY.saveButton);
    expect(onSubmit).toHaveBeenCalledWith({
      monthlyAmount: 83.34,
      name: "Travel",
    });
  });

  it("works out a newly typed amount, not the one saved", () => {
    renderDialog({ budget: yearly });
    fill(COPY.amountLabels.year, "1500");
    fill(COPY.repeatLabel, "threeMonths");
    expect(amountShown("threeMonths")).toBe("375.00");
  });

  it("brings the saved amount back after one typed for another choice", () => {
    renderDialog({ budget: yearly });
    fill(COPY.repeatLabel, "week");
    fill(COPY.amountLabels.week, "20");
    fill(COPY.repeatLabel, "year");
    expect(amountShown("year")).toBe("1,000.00");
  });

  it("brings the saved amount back once a cleared one's period changes", () => {
    renderDialog({ budget: yearly });
    fill(COPY.amountLabels.year, "");
    fill(COPY.repeatLabel, "threeMonths");
    fill(COPY.repeatLabel, "year");
    expect(amountShown("year")).toBe("1,000.00");
  });

  it("asks for the amount of a weekly Budget again by the year", () => {
    renderDialog({
      budget: {
        cadence: { anchorOn: "2026-06-01", every: 1, unit: "week" },
        name: "Groceries",
        periodAmount: 100,
      },
    });
    fill(COPY.repeatLabel, "year");
    expect(amountShown("year")).toBe("");
    expect(screen.getByText(COPY.repeatChanged)).toBeDefined();
  });

  it.each(["threeMonths", "month"])(
    "says nothing applies from today on %s",
    (repeat) => {
      renderDialog({ budget: yearly });
      fill(COPY.repeatLabel, repeat);
      expect(screen.queryByText(COPY.repeatChanged)).toBeNull();
    },
  );

  it("says a change to weekly applies from today", () => {
    renderDialog({ budget: yearly });
    fill(COPY.repeatLabel, "week");
    expect(screen.getByText(COPY.repeatChanged)).toBeDefined();
  });
});
