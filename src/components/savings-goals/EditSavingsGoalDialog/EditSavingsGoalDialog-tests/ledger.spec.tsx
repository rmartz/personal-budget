import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EDIT_SAVINGS_GOAL_DIALOG_COPY as COPY,
  GOAL_LEDGER_FIELD_COPY,
} from "@/components/savings-goals/copy";
import { EditSavingsGoalDialog } from "@/components/savings-goals/EditSavingsGoalDialog/EditSavingsGoalDialog";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { UnreadableLedgerError } from "@/lib/unreadable-ledger-error";

afterEach(cleanup);

const LEDGERS = [
  { cashCap: undefined, id: "ledger-1", name: "Emergency Fund" },
  { cashCap: undefined, id: "ledger-2", name: "Travel" },
];

function makeGoal(
  overrides: Partial<FundedSavingsGoal> = {},
): FundedSavingsGoal {
  return {
    id: "goal-1",
    ledgerId: "ledger-1",
    name: "Vacation",
    targetAmount: 3000,
    fundedAmount: 500,
    owedAmount: 0,
    priority: 1,
    purchases: [],
    closedPeriods: [],
    ...overrides,
  };
}

interface OpenDialogOptions {
  isLedgerUnreadable?: boolean;
  withLedgers?: boolean;
}

function openDialog(
  goal: FundedSavingsGoal,
  { isLedgerUnreadable = false, withLedgers = true }: OpenDialogOptions = {},
) {
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(
    <EditSavingsGoalDialog
      goal={goal}
      isLedgerUnreadable={isLedgerUnreadable}
      ledgers={withLedgers ? LEDGERS : undefined}
      showTriggerLabel
      onSave={onSave}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: COPY.editGoalButton }));
  return onSave;
}

function ledgerSelect(): HTMLSelectElement {
  return screen.getByLabelText<HTMLSelectElement>(GOAL_LEDGER_FIELD_COPY.label);
}

describe("EditSavingsGoalDialog — ledger", () => {
  it("starts on the goal's own ledger", () => {
    openDialog(makeGoal({ ledgerId: "ledger-2" }));
    expect(ledgerSelect().value).toBe("ledger-2");
  });

  it("saves the chosen ledger", async () => {
    const onSave = openDialog(makeGoal());
    fireEvent.change(ledgerSelect(), { target: { value: "ledger-2" } });
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    await vi.waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("goal-1", {
        name: "Vacation",
        targetAmount: 3000,
        ledgerId: "ledger-2",
      });
    });
  });

  it("says why a goal can't leave a ledger with an unreadable record", async () => {
    const onSave = openDialog(makeGoal());
    onSave.mockRejectedValue(new UnreadableLedgerError("ledger-1"));
    fireEvent.change(ledgerSelect(), { target: { value: "ledger-2" } });
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      COPY.unreadableLedgerError,
    );
  });

  it("locks the ledger of a goal with purchases", () => {
    openDialog(
      makeGoal({
        purchases: [{ id: "p1", amount: 400, date: "2026-03-09" }],
      }),
    );
    expect(ledgerSelect().disabled).toBe(true);
  });

  it("explains why a goal with purchases can't move", () => {
    openDialog(
      makeGoal({
        purchases: [{ id: "p1", amount: 400, date: "2026-03-09" }],
      }),
    );
    expect(
      screen.getByText(GOAL_LEDGER_FIELD_COPY.lockedHint.purchases),
    ).toBeDefined();
  });

  it("locks the ledger when a record in it can't be read", () => {
    openDialog(makeGoal(), { isLedgerUnreadable: true });
    expect(ledgerSelect().disabled).toBe(true);
  });

  it("explains why a goal in a ledger with an unreadable record can't move", () => {
    openDialog(makeGoal(), { isLedgerUnreadable: true });
    expect(
      screen.getByText(GOAL_LEDGER_FIELD_COPY.lockedHint["unreadable-ledger"]),
    ).toBeDefined();
  });

  it("still saves a new name when the ledger is locked", async () => {
    const onSave = openDialog(makeGoal(), { isLedgerUnreadable: true });
    fireEvent.change(screen.getByDisplayValue("Vacation"), {
      target: { value: "Trip" },
    });
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    await vi.waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("goal-1", {
        name: "Trip",
        targetAmount: 3000,
        ledgerId: "ledger-1",
      });
    });
  });

  it("has no ledger field when no ledgers are given", () => {
    openDialog(makeGoal(), { withLedgers: false });
    expect(screen.queryByLabelText(GOAL_LEDGER_FIELD_COPY.label)).toBeNull();
  });
});
