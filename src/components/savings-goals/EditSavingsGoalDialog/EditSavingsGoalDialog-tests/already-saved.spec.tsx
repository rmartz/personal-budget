import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { ALREADY_SAVED_FIELD_COPY } from "@/components/savings-goals/AlreadySavedField";
import { EDIT_SAVINGS_GOAL_DIALOG_COPY as COPY } from "@/components/savings-goals/copy";
import {
  EditSavingsGoalDialog,
  type EditSavingsGoalDialogProps,
} from "@/components/savings-goals/EditSavingsGoalDialog/EditSavingsGoalDialog";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

const GOAL: FundedSavingsGoal = {
  id: "trip",
  ledgerId: "ledger-1",
  name: "Trip",
  targetAmount: 2000,
  fundedAmount: 500,
  openingAmount: 500,
  owedAmount: 0,
  priority: 1,
  closedPeriods: [],
  purchases: [],
};

function openDialog(
  loadAlreadySaved: EditSavingsGoalDialogProps["loadAlreadySaved"],
) {
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(
    <EditSavingsGoalDialog
      goal={GOAL}
      loadAlreadySaved={loadAlreadySaved}
      showTriggerLabel
      onSave={onSave}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: COPY.editGoalButton }));
  return onSave;
}

const field = () =>
  screen.queryByLabelText(optionalLabelText(ALREADY_SAVED_FIELD_COPY.label));
const save = () => {
  fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
};

// #849: "Already saved" can change only while the goal is still new.
describe("EditSavingsGoalDialog — already saved", () => {
  it("shows it once the load says it can change", async () => {
    openDialog(() => Promise.resolve({ freeMoney: 1200 }));
    await waitFor(() => {
      expect(field()).not.toBeNull();
    });
  });

  it("hides it once it can't", async () => {
    const load = vi.fn().mockResolvedValue(undefined);
    openDialog(load);
    await waitFor(() => {
      expect(load).toHaveBeenCalled();
    });
    expect(field()).toBeNull();
  });

  it("saves a changed amount", async () => {
    const onSave = openDialog(() => Promise.resolve({ freeMoney: 1200 }));
    await waitFor(() => {
      expect(field()).not.toBeNull();
    });
    fireEvent.change(field()!, { target: { value: "800" } });
    save();
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("trip", {
        ledgerId: "ledger-1",
        name: "Trip",
        openingAmount: 800,
        targetAmount: 2000,
      });
    });
  });

  it("leaves an unchanged amount out of the save", async () => {
    const onSave = openDialog(() => Promise.resolve({ freeMoney: 1200 }));
    await waitFor(() => {
      expect(field()).not.toBeNull();
    });
    save();
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("trip", {
        ledgerId: "ledger-1",
        name: "Trip",
        targetAmount: 2000,
      });
    });
  });
});
