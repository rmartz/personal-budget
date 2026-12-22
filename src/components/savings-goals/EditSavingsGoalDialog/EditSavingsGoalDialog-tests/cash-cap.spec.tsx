import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EDIT_SAVINGS_GOAL_DIALOG_COPY as COPY,
  GOAL_LEDGER_FIELD_COPY,
} from "@/components/savings-goals/copy";
import { EditSavingsGoalDialog } from "@/components/savings-goals/EditSavingsGoalDialog/EditSavingsGoalDialog";
import type { GoalLedgerOption } from "@/components/savings-goals/GoalLedgerField";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import { TARGET_CASH_CAP_WARNING_COPY } from "@/components/savings-goals/TargetCashCapWarning/TargetCashCapWarning.copy";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

const GOAL: FundedGoal = {
  id: "goal-1",
  // In the ledger with the higher cash cap, so picking the other one warns.
  ledgerId: "ledger-2",
  name: "Vacation",
  targetAmount: 800,
  fundedAmount: 200,
  owedAmount: 0,
  priority: 1,
  purchases: [],
  closedPeriods: [],
};

const LEDGERS: GoalLedgerOption[] = [
  { cashCap: 1000, id: "ledger-1", name: "Emergency Fund" },
  { cashCap: 5000, id: "ledger-2", name: "Travel" },
];

const EMERGENCY_FUND: CashCapLedger = { cashCap: 1000, name: "Emergency Fund" };

const WARNING_1000 = TARGET_CASH_CAP_WARNING_COPY.message({
  cashCap: "$1,000.00",
  ledgerName: "Emergency Fund",
});

interface OpenDialogOptions {
  ledger?: CashCapLedger;
  ledgers?: GoalLedgerOption[];
}

function openDialog({ ledger, ledgers }: OpenDialogOptions) {
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(
    <EditSavingsGoalDialog
      goal={GOAL}
      ledger={ledger}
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
    openDialog({ ledger: EMERGENCY_FUND });
    typeTarget("1500");
    expect(screen.getByText(WARNING_1000)).toBeDefined();
  });

  it("shows the warning under the target input", () => {
    openDialog({ ledger: EMERGENCY_FUND });
    typeTarget("1500");
    expect(
      screen
        .getByLabelText(COPY.targetAmountLabel)
        .compareDocumentPosition(screen.getByText(WARNING_1000)),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("still saves a target above the cash cap", () => {
    const onSave = openDialog({ ledger: EMERGENCY_FUND });
    typeTarget("1500");
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    expect(onSave).toHaveBeenCalledWith(
      GOAL.id,
      expect.objectContaining({ targetAmount: 1500 }),
    );
  });

  it("says nothing of a target at or below the cash cap", () => {
    openDialog({ ledger: EMERGENCY_FUND });
    typeTarget("1000");
    expect(screen.queryByText(WARNING_1000)).toBeNull();
  });

  it("describes the target input with the warning", () => {
    openDialog({ ledger: EMERGENCY_FUND });
    typeTarget("1500");
    expect(
      screen
        .getByLabelText(COPY.targetAmountLabel)
        .getAttribute("aria-describedby")
        ?.split(" ")
        .at(-1),
    ).toBe(screen.getByText(WARNING_1000).closest("[role=status]")?.id);
  });

  it("says nothing when the ledger has no cash cap", () => {
    openDialog({ ledger: { cashCap: undefined, name: "Travel" } });
    typeTarget("1500");
    expect(
      document.getElementById(`edit-goal-target-${GOAL.id}-cash-cap`)
        ?.textContent,
    ).toBe("");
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

  it("names the ledger picked once the Ledger field changes", () => {
    openDialog({ ledgers: LEDGERS });
    typeTarget("6000");
    expect(
      screen.getByText(
        TARGET_CASH_CAP_WARNING_COPY.message({
          cashCap: "$5,000.00",
          ledgerName: "Travel",
        }),
      ),
    ).toBeDefined();
    pickLedger("ledger-1");
    expect(screen.getByText(WARNING_1000)).toBeDefined();
  });
});
