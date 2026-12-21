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
  fireEvent.change(screen.getByLabelText(optionalLabelText(COPY.goalLabel)), {
    target: { value: goalId },
  });
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
}

describe("EditTransactionDialog — earmark", () => {
  it("offers no For field when it offers no goals", () => {
    renderDialog();
    expect(
      screen.queryByLabelText(optionalLabelText(COPY.goalLabel)),
    ).toBeNull();
  });

  it("names the empty choice all goals", () => {
    renderDialog({ goals });
    expect(
      screen.getByRole("option", { name: GOAL_PICKER_FIELD_COPY.allGoals }),
    ).toBeDefined();
  });

  it("starts from the goal the deposit is for", () => {
    renderDialog({ goals, initialGoalId: "bike" });
    expect(
      screen.getByLabelText<HTMLSelectElement>(
        optionalLabelText(COPY.goalLabel),
      ).value,
    ).toBe("bike");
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

  it("keeps the deposit's goal when the newly picked one goes", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const props = {
      initialAmount: 500,
      initialDate: "2026-03-09",
      initialDescription: "Bonus",
      initialGoalId: "bike",
      isSubmitting: false,
      onOpenChange: vi.fn(),
      onSubmit,
      open: true,
    } as const;
    const { rerender } = render(
      <EditTransactionDialog {...props} goals={goals} />,
    );
    pick("italy");
    rerender(
      <EditTransactionDialog
        {...props}
        goals={goals.filter((goal) => goal.id !== "italy")}
      />,
    );
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.not.objectContaining({ earmarkGoalId: expect.anything() }),
      );
    });
  });

  it("keeps what the user typed when the goals arrive", () => {
    const props = {
      initialAmount: 500,
      initialDate: "2026-03-09",
      initialDescription: "Bonus",
      initialGoalId: "bike",
      isSubmitting: false,
      onOpenChange: vi.fn(),
      onSubmit: vi.fn(),
      open: true,
    } as const;
    const { rerender } = render(<EditTransactionDialog {...props} />);
    fireEvent.change(screen.getByLabelText(COPY.descriptionLabel), {
      target: { value: "Holiday bonus" },
    });
    rerender(<EditTransactionDialog {...props} goals={goals} />);
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.descriptionLabel).value,
    ).toBe("Holiday bonus");
  });
});
