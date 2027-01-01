import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import {
  EDIT_TRANSACTION_DIALOG_COPY as COPY,
  EditTransactionDialog,
} from "@/components/ledger-transactions/EditTransactionDialog";
import { GOAL_PICKER_FIELD_COPY } from "@/components/ledger-transactions/GoalPickerField";

afterEach(cleanup);

const goals = [
  { id: "italy", name: "Italy", kind: "goal" as const },
  { id: "bike", name: "Bike", kind: "goal" as const },
];

function renderDialog(initialDate: string, initialGoalId?: string) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <EditTransactionDialog
      open
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      isSubmitting={false}
      initialDate={initialDate}
      initialAmount={500}
      initialDescription="Bonus"
      goals={goals}
      initialGoalId={initialGoalId}
      earmarksFrozenThrough="2026-03-15"
    />,
  );
  return onSubmit;
}

function goalField() {
  return screen.getByLabelText<HTMLSelectElement>(
    optionalLabelText(COPY.goalLabel),
  );
}

function redate(date: string) {
  fireEvent.change(screen.getByLabelText(COPY.dateLabel), {
    target: { value: date },
  });
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
}

describe("EditTransactionDialog — earmark lock", () => {
  it("locks For on a deposit dated on or before the latest move out", () => {
    renderDialog("2026-03-10", "italy");
    expect(goalField().disabled).toBe(true);
  });

  it("says why For is locked", () => {
    renderDialog("2026-03-10");
    expect(
      screen.getByText(
        GOAL_PICKER_FIELD_COPY.earmarkFrozenHint("Mar 15, 2026"),
      ),
    ).toBeDefined();
  });

  it("locks For once a deposit is re-dated into the frozen span", () => {
    renderDialog("2026-03-20");
    redate("2026-03-15");
    expect(goalField().disabled).toBe(true);
  });

  it("leaves For free after the latest move out", () => {
    renderDialog("2026-03-20", "italy");
    expect(goalField().disabled).toBe(false);
  });

  it("still saves a new amount on a locked deposit, keeping its goal", async () => {
    const onSubmit = renderDialog("2026-03-10", "italy");
    fireEvent.change(screen.getByLabelText(COPY.amountLabel), {
      target: { value: "650" },
    });
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        date: "2026-03-10",
        amount: 650,
        description: "Bonus",
        notes: "",
        shownAmount: 500,
      });
    });
  });

  it("refuses re-dating a deposit for one goal into the frozen span", () => {
    const onSubmit = renderDialog("2026-03-20", "italy");
    redate("2026-03-15");
    save();
    expect(
      screen.getByText(COPY.earmarkDateFrozenError("Mar 15, 2026")),
    ).toBeDefined();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("refuses re-dating a deposit for one goal out of the frozen span", () => {
    renderDialog("2026-03-10", "italy");
    redate("2026-03-20");
    save();
    expect(
      screen.getByText(COPY.earmarkDateFrozenError("Mar 15, 2026")),
    ).toBeDefined();
  });

  it("drops a goal picked before re-dating into the frozen span", async () => {
    const onSubmit = renderDialog("2026-03-20");
    fireEvent.change(goalField(), { target: { value: "italy" } });
    redate("2026-03-15");
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        date: "2026-03-15",
        amount: 500,
        description: "Bonus",
        notes: "",
        shownAmount: 500,
      });
    });
  });

  it("re-dates a deposit for all goals into the frozen span", async () => {
    const onSubmit = renderDialog("2026-03-20");
    redate("2026-03-15");
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        date: "2026-03-15",
        amount: 500,
        description: "Bonus",
        notes: "",
        shownAmount: 500,
      });
    });
  });
});
