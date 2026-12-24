import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GOAL_FUNDING_HISTORY_COPY as COPY } from "@/components/goal-purchase/copy";
import { GoalFundingHistory } from "@/components/goal-purchase/GoalFundingHistory";
import { WORKED_FIGURE_ROW_COPY } from "@/components/reconcile/WorkedFigureRow";

afterEach(cleanup);

describe("GoalFundingHistory", () => {
  it("says when nothing has funded the goal yet", () => {
    render(<GoalFundingHistory entries={[]} />);
    expect(screen.getByText(COPY.empty)).toBeDefined();
  });

  it("lists each day with its source, day and amount", () => {
    render(
      <GoalFundingHistory
        entries={[{ amount: 450, date: "2026-02-01", kind: "share" }]}
      />,
    );
    expect(screen.getByRole("definition").parentElement?.textContent).toBe(
      `${COPY.share}Feb 1, 2026$450.00`,
    );
  });

  it("names a deposit for the goal by its description", () => {
    render(
      <GoalFundingHistory
        entries={[
          {
            amount: 200,
            date: "2026-12-02",
            description: "Birthday money",
            kind: "earmark",
          },
        ]}
      />,
    );
    expect(screen.getByText("Birthday money")).toBeDefined();
  });

  it("shows funding given back as a positive amount, marked as taken away", () => {
    render(
      <GoalFundingHistory
        entries={[{ amount: -50, date: "2026-12-20", kind: "returned" }]}
      />,
    );
    expect(screen.getByRole("definition").parentElement?.textContent).toBe(
      `−${WORKED_FIGURE_ROW_COPY.subtracted}${COPY.returned}Dec 20, 2026$50.00`,
    );
  });

  it("names money the ledger freed as from the ledger", () => {
    render(
      <GoalFundingHistory
        entries={[{ amount: 40, date: "2026-12-20", kind: "ledger" }]}
      />,
    );
    expect(screen.getByText(COPY.ledger)).toBeDefined();
  });
});
