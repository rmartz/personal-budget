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
import { NewSavingsGoalDialog } from "@/components/savings-goals/NewSavingsGoalDialog/NewSavingsGoalDialog";
import { NEW_SAVINGS_GOAL_DIALOG_COPY as COPY } from "@/components/savings-goals/NewSavingsGoalDialog/NewSavingsGoalDialog.copy";

afterEach(cleanup);

// #849: a new goal can start with money the ledger already holds.
function renderDialog(freeMoney: number | undefined) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <NewSavingsGoalDialog
      freeMoney={freeMoney}
      open={true}
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
    />,
  );
  fireEvent.change(screen.getByLabelText(COPY.nameLabel), {
    target: { value: "Trip" },
  });
  fireEvent.change(screen.getByLabelText(COPY.targetAmountLabel), {
    target: { value: "2000" },
  });
  return onSubmit;
}

function enterAlreadySaved(value: string) {
  fireEvent.change(
    screen.getByLabelText(optionalLabelText(ALREADY_SAVED_FIELD_COPY.label)),
    {
      target: { value },
    },
  );
}

function submit() {
  fireEvent.submit(document.querySelector("form")!);
}

describe("NewSavingsGoalDialog — already saved", () => {
  it("saves the goal with what was entered", async () => {
    const onSubmit = renderDialog(1200);
    enterAlreadySaved("500");
    submit();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith("Trip", 2000, 500);
    });
  });

  it("saves more than the ledger has free", async () => {
    const onSubmit = renderDialog(1200);
    enterAlreadySaved("1500");
    submit();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith("Trip", 2000, 1500);
    });
  });

  it("isn't offered when the ledger's free money isn't known", () => {
    renderDialog(undefined);
    expect(
      screen.queryByLabelText(
        optionalLabelText(ALREADY_SAVED_FIELD_COPY.label),
      ),
    ).toBeNull();
  });
});
