import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_CASH_CAP_WARNING_COPY } from "@/components/goals/copy";
import {
  EDIT_SAVINGS_GOAL_DIALOG_COPY as COPY,
  GOAL_LEDGER_FIELD_COPY,
} from "@/components/savings-goals/copy";
import { EditSavingsGoalDialog } from "@/components/savings-goals/EditSavingsGoalDialog";
import type { GoalLedgerOption } from "@/components/savings-goals/GoalLedgerField";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

const GOAL: FundedSavingsGoal = {
  id: "goal-1",
  // In the ledger with the higher cash cap, so picking the other one warns.
  ledgerId: "ledger-2",
  name: "Vacation",
  targetAmount: 800,
  fundedAmount: 200,
  owedAmount: 0,
  priority: 1,
  kind: "multi",
  purchases: [],
  closedPeriods: [],
};

const LEDGERS: GoalLedgerOption[] = [
  { cashCap: 1000, id: "ledger-1", name: "Emergency Fund" },
  { cashCap: 5000, id: "ledger-2", name: "Travel" },
];

const WARNING_1000 = GOAL_CASH_CAP_WARNING_COPY.label("$1,000.00");

interface OpenDialogOptions {
  cashCap?: number;
  ledgers?: GoalLedgerOption[];
}

function openDialog({ cashCap, ledgers }: OpenDialogOptions) {
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(
    <EditSavingsGoalDialog
      cashCap={cashCap}
      goal={GOAL}
      ledgers={ledgers}
      showTriggerLabel
      onSave={onSave}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: COPY.editGoalButton }));
  return onSave;
}

function typeTarget(value: string) {
  fireEvent.change(screen.getByLabelText(COPY.targetAmountLabel), {
    target: { value },
  });
}

function pickLedger(ledgerId: string) {
  fireEvent.change(screen.getByLabelText(GOAL_LEDGER_FIELD_COPY.label), {
    target: { value: ledgerId },
  });
}

describe("EditSavingsGoalDialog — cash cap warning", () => {
  it("warns while a target above the ledger's cash cap is typed", () => {
    openDialog({ cashCap: 1000 });
    typeTarget("1500");
    expect(screen.getByText(WARNING_1000)).toBeDefined();
  });

  it("opens the warning without saving when it is clicked", () => {
    const onSave = openDialog({ cashCap: 1000 });
    typeTarget("1500");
    fireEvent.click(screen.getByRole("button", { name: WARNING_1000 }));
    expect(onSave).not.toHaveBeenCalled();
  });

  it("says nothing of a target at or below the cash cap", () => {
    openDialog({ cashCap: 1000 });
    typeTarget("1000");
    expect(screen.queryByText(WARNING_1000)).toBeNull();
  });

  it("describes the target input with the warning", () => {
    openDialog({ cashCap: 1000 });
    typeTarget("1500");
    expect(
      screen
        .getByLabelText(COPY.targetAmountLabel)
        .getAttribute("aria-describedby"),
    ).toBe(screen.getByText(WARNING_1000).closest("[role=status]")?.id);
  });

  it("says nothing when the ledger has no cash cap", () => {
    openDialog({});
    typeTarget("1500");
    expect(document.querySelector('[data-icon="warning"]')).toBeNull();
  });

  it("warns once a ledger with a lower cash cap is picked", () => {
    openDialog({ ledgers: LEDGERS });
    typeTarget("1500");
    pickLedger("ledger-1");
    expect(screen.getByText(WARNING_1000)).toBeDefined();
  });

  it("drops the warning once a ledger with a higher cash cap is picked", () => {
    openDialog({ ledgers: LEDGERS });
    pickLedger("ledger-1");
    typeTarget("1500");
    expect(screen.getByText(WARNING_1000)).toBeDefined();
    pickLedger("ledger-2");
    expect(screen.queryByText(WARNING_1000)).toBeNull();
  });
});
