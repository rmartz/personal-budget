import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GOAL_ETA_COPY } from "@/components/goals/copy";
import { GoalEta } from "@/components/goals/GoalEta";
import { monthYearFormatter } from "@/lib/formatters";

afterEach(cleanup);

describe("GoalEta", () => {
  it("shows the month a goal is expected to be funded by", () => {
    const date = new Date(2027, 2, 1);
    const { container } = render(<GoalEta eta={{ kind: "eta", date }} />);
    expect(container.textContent).toContain(monthYearFormatter.format(date));
    expect(screen.getByText(GOAL_ETA_COPY.etaSource)).toBeDefined();
  });

  it("puts the tooltip on the date, leaving the term plain", () => {
    const date = new Date(2027, 2, 1);
    const { container } = render(<GoalEta eta={{ kind: "eta", date }} />);
    const trigger = container.querySelector("[data-slot='tooltip-trigger']");
    expect(trigger?.textContent).toContain(monthYearFormatter.format(date));
    expect(trigger?.textContent).not.toContain(GOAL_ETA_COPY.term);
  });

  it("shows a dash, and why, when the budgets take every deposit", () => {
    const { container } = render(<GoalEta eta={{ kind: "no-rate" }} />);
    expect(container.textContent).toContain(GOAL_ETA_COPY.placeholder);
    expect(screen.getByText(GOAL_ETA_COPY.noRate)).toBeDefined();
  });

  it("shows a dash, and why, with no earlier month of deposits", () => {
    const { container } = render(<GoalEta eta={{ kind: "no-history" }} />);
    expect(container.textContent).toContain(GOAL_ETA_COPY.placeholder);
    expect(screen.getByText(GOAL_ETA_COPY.noHistory)).toBeDefined();
  });
});
