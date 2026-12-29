import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { LedgerNextSteps } from "@/components/ledger-detail/LedgerNextSteps/LedgerNextSteps";

afterEach(cleanup);

function renderNextSteps() {
  const props = {
    onAddBill: vi.fn(),
    onAddBudget: vi.fn(),
    onAddDeposit: vi.fn(),
    onAddExpense: vi.fn(),
    onAddGoal: vi.fn(),
  };
  render(<LedgerNextSteps {...props} />);
  return props;
}

describe("LedgerNextSteps", () => {
  it("calls onAddBill from the Bill button", () => {
    const { onAddBill } = renderNextSteps();
    fireEvent.click(
      screen.getByRole("button", {
        name: LEDGER_DETAIL_COPY.nextStepsBillButton,
      }),
    );
    expect(onAddBill).toHaveBeenCalledOnce();
  });

  it("offers no Bill without onAddBill", () => {
    render(
      <LedgerNextSteps
        onAddBudget={vi.fn()}
        onAddDeposit={vi.fn()}
        onAddExpense={vi.fn()}
        onAddGoal={vi.fn()}
      />,
    );
    expect(
      screen.queryByRole("button", {
        name: LEDGER_DETAIL_COPY.nextStepsBillButton,
      }),
    ).toBeNull();
  });

  it("calls onAddDeposit from the deposit button", () => {
    const { onAddDeposit } = renderNextSteps();
    fireEvent.click(
      screen.getByRole("button", {
        name: LEDGER_DETAIL_COPY.nextStepsDepositButton,
      }),
    );
    expect(onAddDeposit).toHaveBeenCalledOnce();
  });

  it("calls onAddExpense from the expense button", () => {
    const { onAddExpense } = renderNextSteps();
    fireEvent.click(
      screen.getByRole("button", {
        name: LEDGER_DETAIL_COPY.nextStepsExpenseButton,
      }),
    );
    expect(onAddExpense).toHaveBeenCalledOnce();
  });

  it("calls onAddBudget from the budget button", () => {
    const { onAddBudget } = renderNextSteps();
    fireEvent.click(
      screen.getByRole("button", {
        name: LEDGER_DETAIL_COPY.nextStepsBudgetButton,
      }),
    );
    expect(onAddBudget).toHaveBeenCalledOnce();
  });

  it("calls onAddGoal from the goal button", () => {
    const { onAddGoal } = renderNextSteps();
    fireEvent.click(
      screen.getByRole("button", {
        name: LEDGER_DETAIL_COPY.nextStepsGoalButton,
      }),
    );
    expect(onAddGoal).toHaveBeenCalledOnce();
  });
});
