import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_PURCHASE_FORM_COPY } from "@/components/goal-purchase/copy";
import { GoalPurchaseForm } from "@/components/goal-purchase/GoalPurchaseForm";

afterEach(cleanup);

describe("GoalPurchaseForm — kind field", () => {
  it("shows the kind field between the heading and the amount", () => {
    render(
      <GoalPurchaseForm
        ledgerCashBalance={10000}
        ledgerName="Primary"
        defaultAmount={5000}
        kindField={<span>Kind goes here</span>}
        onSubmit={vi.fn()}
      />,
    );
    const kindField = screen.getByText("Kind goes here");
    expect(
      screen
        .getByText(GOAL_PURCHASE_FORM_COPY.title)
        .compareDocumentPosition(kindField),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(
      kindField.compareDocumentPosition(
        screen.getByLabelText(GOAL_PURCHASE_FORM_COPY.amountLabel),
      ),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("keeps the kind field out of the form, so pressing it never submits", () => {
    render(
      <GoalPurchaseForm
        ledgerCashBalance={10000}
        ledgerName="Primary"
        defaultAmount={5000}
        kindField={<span>Kind goes here</span>}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByText("Kind goes here").closest("form")).toBeNull();
  });

  it("leaves the closing hint to the kind field when it is shown", () => {
    render(
      <GoalPurchaseForm
        closesGoal
        ledgerCashBalance={10000}
        ledgerName="Primary"
        defaultAmount={5000}
        kindField={<span>Kind goes here</span>}
        onSubmit={vi.fn()}
      />,
    );
    expect(
      screen.queryByText(GOAL_PURCHASE_FORM_COPY.closesGoalHint),
    ).toBeNull();
  });
});
