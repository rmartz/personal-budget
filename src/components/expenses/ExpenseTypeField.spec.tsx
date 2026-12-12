import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ReconciliationExpenseType } from "@/lib/firebase/schema/reconciliation-expenses";

import { EXPENSE_TYPE_COPY } from "./ExpenseType.copy";
import { ExpenseTypeField } from "./ExpenseTypeField";

afterEach(cleanup);

const OPTIONS = [
  {
    option: ReconciliationExpenseType.StatementBalance,
    other: ReconciliationExpenseType.RunningBalance,
  },
  {
    option: ReconciliationExpenseType.RunningBalance,
    other: ReconciliationExpenseType.StatementBalance,
  },
];

function getOption(option: ReconciliationExpenseType) {
  return screen.getByRole("button", { name: EXPENSE_TYPE_COPY.labels[option] });
}

describe.each(OPTIONS)("ExpenseTypeField — $option", ({ option, other }) => {
  it("describes the option with its hint", () => {
    render(<ExpenseTypeField type={option} onTypeChange={vi.fn()} />);
    const hintId = getOption(option).getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(hintId)?.textContent).toBe(
      EXPENSE_TYPE_COPY.hints[option],
    );
  });

  it("marks only the current type as pressed", () => {
    render(<ExpenseTypeField type={option} onTypeChange={vi.fn()} />);
    expect(
      [option, other].map((value) =>
        getOption(value).getAttribute("aria-pressed"),
      ),
    ).toEqual(["true", "false"]);
  });

  it("calls onTypeChange with the clicked type", () => {
    const onTypeChange = vi.fn();
    render(<ExpenseTypeField type={other} onTypeChange={onTypeChange} />);
    fireEvent.click(getOption(option));
    expect(onTypeChange).toHaveBeenCalledExactlyOnceWith(option);
  });
});
