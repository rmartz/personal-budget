import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { ONE_OFF_DEPOSIT_FIELD_COPY } from "@/components/ledger-transactions/OneOffDepositField";
import {
  ADD_DEPOSIT_DIALOG_COPY as COPY,
  AddDepositDialog,
  type DepositGoalOption,
} from "@/components/ledgers/AddDepositDialog";

afterEach(cleanup);

const italy: DepositGoalOption = {
  id: "italy",
  name: "Italy",
  kind: "goal",
  leftToFund: 100,
};

function renderDialog(goals?: DepositGoalOption[]) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <AddDepositDialog
      open
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      isSubmitting={false}
      goals={goals}
    />,
  );
  return onSubmit;
}

function oneOffBox() {
  return screen.queryByLabelText<HTMLInputElement>(
    ONE_OFF_DEPOSIT_FIELD_COPY.label,
  );
}

function fillIn(amount: string) {
  fireEvent.change(screen.getByLabelText(COPY.amountLabel), {
    target: { value: amount },
  });
  fireEvent.change(
    screen.getByLabelText(optionalLabelText(COPY.descriptionLabel)),
    {
      target: { value: "Bonus" },
    },
  );
}

function pick(goalId: string) {
  fireEvent.change(screen.getByLabelText(optionalLabelText(COPY.goalLabel)), {
    target: { value: goalId },
  });
}

function checkOneOff() {
  fireEvent.click(screen.getByLabelText(ONE_OFF_DEPOSIT_FIELD_COPY.label));
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
}

describe("AddDepositDialog — one-off", () => {
  it("offers the mark, unchecked, on a deposit for all goals", () => {
    renderDialog([italy]);
    expect(oneOffBox()?.checked).toBe(false);
  });

  it("offers the mark in a ledger with no goals", () => {
    renderDialog([]);
    expect(oneOffBox()).not.toBeNull();
  });

  it("hides the mark while For names a goal", () => {
    renderDialog([italy]);
    pick("italy");
    expect(oneOffBox()).toBeNull();
  });

  it("clears the mark when a goal is chosen", () => {
    renderDialog([italy]);
    checkOneOff();
    pick("italy");
    pick("");
    expect(oneOffBox()?.checked).toBe(false);
  });

  it("saves a checked deposit as one-off", async () => {
    const onSubmit = renderDialog([italy]);
    fillIn("50");
    checkOneOff();
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        date: expect.any(String) as unknown,
        amount: 50,
        description: "Bonus",
        kind: "oneOff",
      });
    });
  });

  it("saves an unchecked deposit with no kind", async () => {
    const onSubmit = renderDialog([italy]);
    fillIn("50");
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        date: expect.any(String) as unknown,
        amount: 50,
        description: "Bonus",
      });
    });
  });

  it("saves a deposit for a goal with no kind", async () => {
    const onSubmit = renderDialog([italy]);
    fillIn("50");
    checkOneOff();
    pick("italy");
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        date: expect.any(String) as unknown,
        amount: 50,
        description: "Bonus",
        goalId: "italy",
      });
    });
  });
});
