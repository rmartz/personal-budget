import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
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
const bike: DepositGoalOption = {
  id: "bike",
  name: "Bike",
  kind: "goal",
  leftToFund: 0,
};

function renderDialog(goals?: DepositGoalOption[], initialGoalId?: string) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <AddDepositDialog
      open
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      isSubmitting={false}
      goals={goals}
      initialGoalId={initialGoalId}
    />,
  );
  return onSubmit;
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

function save() {
  fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
}

describe("AddDepositDialog — For", () => {
  it("offers no For field in a ledger with no open goals", () => {
    renderDialog([]);
    expect(
      screen.queryByLabelText(optionalLabelText(COPY.goalLabel)),
    ).toBeNull();
  });

  it("starts out for the goal it was opened for", () => {
    renderDialog([italy, bike], "bike");
    expect(
      screen.getByLabelText<HTMLSelectElement>(
        optionalLabelText(COPY.goalLabel),
      ).value,
    ).toBe("bike");
  });

  it("is for all goals by default", () => {
    renderDialog([italy, bike]);
    expect(
      screen.getByLabelText<HTMLSelectElement>(
        optionalLabelText(COPY.goalLabel),
      ).value,
    ).toBe("");
  });

  it("saves a deposit for all goals with no goalId", async () => {
    const onSubmit = renderDialog([italy, bike]);
    fillIn("50");
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.not.objectContaining({ goalId: expect.anything() }),
      );
    });
  });

  it("saves a deposit for one goal in its goalId", async () => {
    const onSubmit = renderDialog([italy, bike]);
    fillIn("50");
    pick("italy");
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ goalId: "italy" }),
      );
    });
  });

  it("says where the rest goes when the deposit is more than the goal needs", () => {
    renderDialog([italy, bike]);
    fillIn("500");
    pick("italy");
    expect(
      screen.getByText(COPY.overflowNote("Italy", "$100.00", "$400.00")),
    ).toBeDefined();
  });

  it("says nothing when the goal needs all of it", () => {
    renderDialog([italy, bike]);
    fillIn("100");
    pick("italy");
    expect(
      screen.queryByText(COPY.overflowNote("Italy", "$100.00", "$0.00")),
    ).toBeNull();
  });
});
