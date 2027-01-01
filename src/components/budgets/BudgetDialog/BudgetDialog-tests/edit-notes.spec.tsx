import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  BUDGET_DIALOG_COPY as COPY,
  BudgetDialog,
} from "@/components/budgets/BudgetDialog";
import { optionalLabelText } from "@/components/field-label/FieldLabel";

beforeEach(() => {
  // A Wednesday.
  vi.useFakeTimers({ now: new Date(2027, 0, 6, 12), toFake: ["Date"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderDialog(props: Partial<Parameters<typeof BudgetDialog>[0]> = {}) {
  render(
    <BudgetDialog open onOpenChange={vi.fn()} onSubmit={vi.fn()} {...props} />,
  );
}

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const weekly = {
  cadence: { anchorOn: "2026-11-06", every: 1, unit: "week" },
  createdAt: "2026-11-06",
  name: "Groceries",
  periodAmount: 100,
} as const;

describe("BudgetDialog — what an edit does to the money (#1376)", () => {
  it("says a change applies from today", () => {
    renderDialog({ budget: { monthlyAmount: 400, name: "Groceries" } });
    fill(COPY.repeatLabel, "week");
    expect(screen.getByText(COPY.repeatChanged)).toBeDefined();
  });

  it("says a lower amount leaves what the Budget has", () => {
    renderDialog({ budget: weekly });
    fill(COPY.amountLabels.week, "60");
    expect(screen.getByText(COPY.amountChanged.lowered)).toBeDefined();
  });

  // With nothing spent, it changes as if it was created that way.
  it.each([
    ["the month it was created", "2027-01-02", "2027-01-06"],
    ["the day after that month", "2027-01-02", "2027-02-01"],
  ])("says nothing of what it keeps in %s", (_, createdAt, today) => {
    vi.setSystemTime(new Date(`${today}T12:00:00`));
    renderDialog({ budget: { ...weekly, createdAt } });
    fill(COPY.amountLabels.week, "60");
    expect(screen.queryByText(COPY.amountChanged.lowered)).toBeNull();
    fill(COPY.repeatLabel, "month");
    expect(screen.queryByText(COPY.repeatChanged)).toBeNull();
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

  it("says nothing about a raise with other days while it may be new", () => {
    renderDialog({ budget: { ...weekly, createdAt: "2027-01-04" } });
    fill(COPY.amountLabels.week, "105");
    expect(screen.getByText(COPY.amountChanged.raised)).toBeDefined();
    fill(COPY.weekdayLabel, "1");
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
    expect(screen.queryByText(COPY.repeatChanged)).toBeNull();
  });

  it("says nothing on a new Budget", () => {
    renderDialog({});
    fill(optionalLabelText(COPY.capLabel), "50");
    expect(screen.queryByText(COPY.capLowered)).toBeNull();
  });
});
