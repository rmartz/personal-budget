import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { GOAL_PICKER_FIELD_COPY } from "@/components/ledger-transactions/GoalPickerField";
import {
  ADD_DEPOSIT_DIALOG_COPY as COPY,
  AddDepositDialog,
} from "@/components/ledgers/AddDepositDialog";

afterEach(cleanup);

const goals = [
  { id: "italy", name: "Italy", kind: "goal" as const, leftToFund: 100 },
];

function renderDialog() {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <AddDepositDialog
      open
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      isSubmitting={false}
      goals={goals}
      earmarksFrozenThrough="2026-03-15"
    />,
  );
  return onSubmit;
}

function backdate(date: string) {
  fireEvent.change(screen.getByLabelText(COPY.dateLabel), {
    target: { value: date },
  });
}

const hint = GOAL_PICKER_FIELD_COPY.earmarkFrozenHint("Mar 15, 2026");

describe("AddDepositDialog — earmark lock", () => {
  it("locks For on a deposit dated on the latest move out", () => {
    renderDialog();
    backdate("2026-03-15");
    expect(
      screen.getByLabelText<HTMLSelectElement>(
        optionalLabelText(COPY.goalLabel),
      ).disabled,
    ).toBe(true);
  });

  it("says why For is locked", () => {
    renderDialog();
    backdate("2026-03-15");
    expect(screen.getByText(hint)).toBeDefined();
  });

  it("saves a backdated deposit for all goals", async () => {
    const onSubmit = renderDialog();
    fireEvent.change(screen.getByLabelText(optionalLabelText(COPY.goalLabel)), {
      target: { value: "italy" },
    });
    backdate("2026-03-01");
    fireEvent.change(screen.getByLabelText(COPY.amountLabel), {
      target: { value: "50" },
    });
    fireEvent.change(
      screen.getByLabelText(optionalLabelText(COPY.descriptionLabel)),
      {
        target: { value: "Bonus" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        date: "2026-03-01",
        amount: 50,
        description: "Bonus",
      });
    });
  });

  it("leaves For free after the latest move out", () => {
    renderDialog();
    backdate("2026-03-16");
    expect(
      screen.getByLabelText<HTMLSelectElement>(
        optionalLabelText(COPY.goalLabel),
      ).disabled,
    ).toBe(false);
  });
});
