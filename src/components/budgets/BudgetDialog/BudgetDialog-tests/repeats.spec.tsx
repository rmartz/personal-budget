import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ADVANCED_SECTION_COPY } from "@/components/advanced-section/AdvancedSection";
import {
  BUDGET_DIALOG_COPY as COPY,
  BudgetDialog,
} from "@/components/budgets/BudgetDialog";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import type { BudgetRepeat } from "@/lib/budgets/budget-repeat";

beforeEach(() => {
  // A Wednesday.
  vi.useFakeTimers({ now: new Date(2027, 0, 6, 12), toFake: ["Date"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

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

/** Fills a new Budget of $100 each time that repeats as `repeat` says. */
function enter(repeat: BudgetRepeat) {
  fill(COPY.nameLabel, "Groceries");
  fill(COPY.repeatLabel, repeat);
  fill(COPY.amountLabels[repeat], "100");
}

const weekly = {
  cadence: { anchorOn: "2026-11-06", every: 1, unit: "week" },
  name: "Groceries",
  periodAmount: 100,
} as const;

describe("BudgetDialog — Repeats (#1307)", () => {
  it("starts on Monthly, with no Advanced section", () => {
    renderDialog();
    expect(
      screen.getByLabelText<HTMLSelectElement>(COPY.repeatLabel).value,
    ).toBe("month");
    expect(screen.queryByText(ADVANCED_SECTION_COPY.title)).toBeNull();
  });

  it.each([
    ["week", { anchorOn: "2027-01-04", every: 1, unit: "week" }],
    ["twoWeeks", { anchorOn: "2027-01-04", every: 2, unit: "week" }],
    [
      "twiceMonthly",
      { anchorOn: "2026-12-01", every: 1, secondDay: 15, unit: "twiceMonthly" },
    ],
  ] as const)("saves %s from its default start", (repeat, cadence) => {
    const onSubmit = renderDialog();
    enter(repeat);
    press(COPY.createButton);
    expect(onSubmit).toHaveBeenCalledWith({
      cadence,
      name: "Groceries",
      periodAmount: 100,
    });
  });

  it.each([
    ["week", COPY.startSummary.week({ weekday: 1 })],
    ["twoWeeks", COPY.startSummary.twoWeeks({ day: "Jan 4" })],
    [
      "twiceMonthly",
      COPY.startSummary.twiceMonthly({ first: "1st", second: "15th" }),
    ],
  ] as const)("says when %s starts on the closed line", (repeat, summary) => {
    renderDialog();
    fill(COPY.repeatLabel, repeat);
    expect(screen.getByText(summary)).toBeDefined();
  });

  // $434.82 and $217.41: what it needs is a cost, so it rounds up (#1349).
  it.each([
    ["week", "$435"],
    ["twoWeeks", "$218"],
  ] as const)(
    "says what an amount for %s collects a month, rounded up",
    (repeat, amount) => {
      renderDialog();
      enter(repeat);
      expect(
        screen.getByText(COPY.steadyMonthly[repeat]({ amount })),
      ).toBeDefined();
    },
  );

  it("saves the day picked for weeks to start on", () => {
    const onSubmit = renderDialog();
    enter("week");
    fill(COPY.weekdayLabel, "5");
    press(COPY.createButton);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        cadence: { anchorOn: "2027-01-01", every: 1, unit: "week" },
      }),
    );
  });

  it("says when the current 2 weeks end", () => {
    renderDialog();
    enter("twoWeeks");
    fill(COPY.startDateLabel, "2027-01-01");
    expect(
      screen.getByText(COPY.startDateNote({ end: "Jan 14", start: "Jan 1" })),
    ).toBeDefined();
  });

  it.each([
    ["today", "2027-01-06"],
    ["13 days ago", "2026-12-24"],
  ])("saves 2 weeks that started %s", (_, anchorOn) => {
    const onSubmit = renderDialog();
    enter("twoWeeks");
    fill(COPY.startDateLabel, anchorOn);
    press(COPY.createButton);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        cadence: { anchorOn, every: 2, unit: "week" },
      }),
    );
  });

  const outside = [
    ["still to come", "2027-01-07"],
    ["14 days ago", "2026-12-23"],
    ["blank", ""],
  ] as const;

  it.each(outside)("says which days a start %s can be", (_, startOn) => {
    renderDialog();
    enter("twoWeeks");
    fill(COPY.startDateLabel, startOn);
    press(COPY.createButton);
    expect(screen.getByRole("alert").textContent).toBe(
      COPY.startDateInvalid({ first: "Dec 24", last: "Jan 6" }),
    );
  });

  it.each(outside)("doesn't save a start %s", (_, startOn) => {
    const onSubmit = renderDialog();
    enter("twoWeeks");
    fill(COPY.startDateLabel, startOn);
    press(COPY.createButton);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("closes Advanced when another choice follows a refused start", () => {
    renderDialog();
    enter("twoWeeks");
    fill(COPY.startDateLabel, "2027-01-07");
    press(COPY.createButton);
    fill(COPY.repeatLabel, "week");
    expect(
      screen
        .getByRole("button", { name: ADVANCED_SECTION_COPY.title })
        .getAttribute("aria-expanded"),
    ).toBe("false");
  });

  it("goes back to the default start when another choice follows a refused one", () => {
    renderDialog();
    enter("twoWeeks");
    fill(COPY.startDateLabel, "2027-01-07");
    fill(COPY.repeatLabel, "week");
    fill(COPY.repeatLabel, "twoWeeks");
    expect(
      screen.getByText(COPY.startSummary.twoWeeks({ day: "Jan 4" })),
    ).toBeDefined();
  });

  it("limits the date picker to the days it can have started", () => {
    renderDialog();
    enter("twoWeeks");
    const { max, min } = screen.getByLabelText<HTMLInputElement>(
      COPY.startDateLabel,
    );
    expect({ max, min }).toEqual({ max: "2027-01-06", min: "2026-12-24" });
  });

  it("says a second day can't be the first again", () => {
    renderDialog();
    enter("twiceMonthly");
    fill(COPY.secondDayLabel, "1");
    press(COPY.createButton);
    expect(screen.getByRole("alert").textContent).toBe(COPY.secondDayInvalid);
  });

  it("says two days can't both be February's last", () => {
    renderDialog();
    enter("twiceMonthly");
    fill(COPY.firstDayLabel, "30");
    fill(COPY.secondDayLabel, "31");
    press(COPY.createButton);
    expect(screen.getByRole("alert").textContent).toBe(COPY.daysFallTogether);
  });

  it("doesn't save a second day that is the first again", () => {
    const onSubmit = renderDialog();
    enter("twiceMonthly");
    fill(COPY.secondDayLabel, "1");
    press(COPY.createButton);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("saves a $0 carryover cap", () => {
    const onSubmit = renderDialog();
    enter("week");
    fill(optionalLabelText(COPY.capLabel), "0");
    press(COPY.createButton);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ targetAmount: 0 }),
    );
  });

  it("says a weekly Budget's free money lasts into next month", () => {
    renderDialog({ freeMoney: 5000 });
    enter("week");
    // January's 4 weeks from the 4th, and February's buffer.
    expect(
      screen.getByText(COPY.openingFundedAhead({ amount: "$482.16" })),
    ).toBeDefined();
  });
});

describe("BudgetDialog — editing how it repeats (#1307)", () => {
  it("shows a weekly Budget's amount and weekday", () => {
    renderDialog({ budget: weekly });
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.amountLabels.week).value,
    ).toBe("100.00");
    expect(
      screen.getByText(COPY.startSummary.week({ weekday: 5 })),
    ).toBeDefined();
  });

  it("shows when the current 2 weeks started, not an older start", () => {
    renderDialog({
      budget: {
        ...weekly,
        cadence: { anchorOn: "2026-11-06", every: 2, unit: "week" },
      },
    });
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.startDateLabel).value,
    ).toBe("2027-01-01");
  });

  it("says a change applies from today", () => {
    renderDialog({ budget: { monthlyAmount: 400, name: "Groceries" } });
    fill(COPY.repeatLabel, "week");
    expect(screen.getByText(COPY.repeatChanged)).toBeDefined();
  });

  it("asks for the amount again when another choice is picked", () => {
    renderDialog({ budget: weekly });
    fill(COPY.repeatLabel, "twoWeeks");
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.amountLabels.twoWeeks).value,
    ).toBe("");
  });

  it("brings the saved amount back with the saved choice", () => {
    renderDialog({ budget: weekly });
    fill(COPY.repeatLabel, "month");
    fill(COPY.repeatLabel, "week");
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.amountLabels.week).value,
    ).toBe("100.00");
  });

  it("says nothing about a change until there is one", () => {
    renderDialog({ budget: weekly });
    expect(screen.queryByText(COPY.repeatChanged)).toBeNull();
  });

  it("saves a weekly Budget turned monthly with a monthly amount", () => {
    const onSubmit = renderDialog({ budget: weekly });
    fill(COPY.repeatLabel, "month");
    fill(COPY.amountLabels.month, "400");
    press(COPY.saveButton);
    expect(onSubmit).toHaveBeenCalledWith({
      monthlyAmount: 400,
      name: "Groceries",
    });
  });

  it("asks for the amount again on a cadence it doesn't offer", () => {
    renderDialog({
      budget: {
        ...weekly,
        cadence: { anchorOn: "2026-11-06", every: 3, unit: "month" },
      },
    });
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.amountLabels.month).value,
    ).toBe("");
  });
});

describe("BudgetDialog — what an edit does to the money (#1376)", () => {
  it("says a lower amount leaves what the Budget has", () => {
    renderDialog({ budget: weekly });
    fill(COPY.amountLabels.week, "60");
    expect(screen.getByText(COPY.amountChanged.lowered)).toBeDefined();
  });

  it("says a higher amount waits for a deposit", () => {
    renderDialog({ budget: weekly });
    fill(COPY.amountLabels.week, "120");
    expect(screen.getByText(COPY.amountChanged.raised)).toBeDefined();
  });

  it.each([
    ["created", { createdAt: "2027-01-06" }],
    ["already changed", { priorSettings: { "2027-01-06": { priority: 1 } } }],
  ])("says nothing about a raise on the day it was %s", (_, budget) => {
    renderDialog({ budget: { ...weekly, ...budget } });
    fill(COPY.amountLabels.week, "120");
    expect(screen.queryByText(COPY.amountChanged.raised)).toBeNull();
  });

  it("says when a lower cap applies and what it gives back", () => {
    renderDialog({ budget: weekly });
    fill(optionalLabelText(COPY.capLabel), "50");
    expect(screen.getByText(COPY.capLowered)).toBeDefined();
  });

  it("says nothing before anything changes", () => {
    renderDialog({ budget: weekly });
    expect(screen.queryByText(COPY.amountChanged.lowered)).toBeNull();
    expect(screen.queryByText(COPY.amountChanged.raised)).toBeNull();
    expect(screen.queryByText(COPY.capLowered)).toBeNull();
  });

  it("says nothing on a new Budget", () => {
    renderDialog({});
    fill(optionalLabelText(COPY.capLabel), "50");
    expect(screen.queryByText(COPY.capLowered)).toBeNull();
  });
});
