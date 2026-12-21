import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EDIT_TRANSACTION_DIALOG_COPY as COPY,
  EditTransactionDialog,
} from "@/components/ledger-transactions/EditTransactionDialog";

afterEach(cleanup);

const goals = [
  { id: "italy", name: "Italy", kind: "goal" as const },
  { id: "bike", name: "Bike", kind: "goal" as const },
];

function renderDialog(
  props: { goals?: typeof goals; initialGoalId?: string } = {},
) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <EditTransactionDialog
      open
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      isSubmitting={false}
      initialDate="2026-03-09"
      initialAmount={500}
      initialDescription="Bonus"
      {...props}
    />,
  );
  return onSubmit;
}

function pick(goalId: string) {
  fireEvent.change(screen.getByLabelText(COPY.goalLabel), {
    target: { value: goalId },
  });
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
}

describe("EditTransactionDialog — earmark", () => {
  it("offers no For field when it offers no goals", () => {
    renderDialog();
    expect(screen.queryByLabelText(COPY.goalLabel)).toBeNull();
  });

  it("names the empty choice all goals", () => {
    renderDialog({ goals });
    expect(
      screen.getByRole("option", { name: COPY.allGoalsOption }),
    ).toBeDefined();
  });

  it("starts from the goal the deposit is for", () => {
    renderDialog({ goals, initialGoalId: "bike" });
    expect(screen.getByLabelText<HTMLSelectElement>(COPY.goalLabel).value).toBe(
      "bike",
    );
  });

  it("leaves the earmark alone when the user keeps it", async () => {
    const onSubmit = renderDialog({ goals, initialGoalId: "bike" });
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.not.objectContaining({ earmarkGoalId: expect.anything() }),
      );
    });
  });

  it("leaves the earmark alone when picked away and back", async () => {
    const onSubmit = renderDialog({ goals, initialGoalId: "bike" });
    pick("italy");
    pick("bike");
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.not.objectContaining({ earmarkGoalId: expect.anything() }),
      );
    });
  });

  it("saves a newly picked goal", async () => {
    const onSubmit = renderDialog({ goals });
    pick("italy");
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ earmarkGoalId: "italy" }),
      );
    });
  });

  it("puts the deposit back to all goals as null", async () => {
    const onSubmit = renderDialog({ goals, initialGoalId: "bike" });
    pick("");
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ earmarkGoalId: null }),
      );
    });
  });
});
