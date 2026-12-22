import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { ALREADY_SAVED_FIELD_COPY } from "@/components/savings-goals/AlreadySavedField/AlreadySavedField.copy";
import { GOAL_LEDGER_FIELD_COPY } from "@/components/savings-goals/copy";
import { NewSavingsGoalDialog } from "@/components/savings-goals/NewSavingsGoalDialog";
import type { NewGoalLedgerPicker } from "@/components/savings-goals/NewSavingsGoalDialog/NewSavingsGoalDialogView";

afterEach(cleanup);

const LEDGERS = [
  { cashCap: undefined, id: "ledger-general", name: "General" },
  { cashCap: 1000, id: "ledger-cars", name: "Car Maintenance" },
];

function renderDialog(ledgerPicker?: NewGoalLedgerPicker) {
  render(
    <NewSavingsGoalDialog
      ledgerPicker={ledgerPicker}
      open
      onOpenChange={vi.fn()}
      onSubmit={vi.fn().mockResolvedValue(undefined)}
    />,
  );
}

describe("NewSavingsGoalDialog — ledger picker (#1115)", () => {
  it("has no Ledger field when opened from a ledger", () => {
    renderDialog();
    expect(screen.queryByLabelText(GOAL_LEDGER_FIELD_COPY.label)).toBeNull();
  });

  it("shows the picked ledger", () => {
    renderDialog({
      ledgerId: "ledger-cars",
      ledgers: LEDGERS,
      onLedgerChange: vi.fn(),
    });
    expect(
      screen.getByLabelText<HTMLSelectElement>(GOAL_LEDGER_FIELD_COPY.label)
        .value,
    ).toBe("ledger-cars");
  });

  it("reports a newly picked ledger", () => {
    const onLedgerChange = vi.fn();
    renderDialog({
      ledgerId: "ledger-general",
      ledgers: LEDGERS,
      onLedgerChange,
    });
    fireEvent.change(screen.getByLabelText(GOAL_LEDGER_FIELD_COPY.label), {
      target: { value: "ledger-cars" },
    });
    expect(onLedgerChange).toHaveBeenCalledExactlyOnceWith("ledger-cars");
  });

  it("doesn't warn about moving a goal that is being created", () => {
    renderDialog({
      ledgerId: "ledger-cars",
      ledgers: LEDGERS,
      onLedgerChange: vi.fn(),
    });
    expect(screen.queryByText(GOAL_LEDGER_FIELD_COPY.moveWarning)).toBeNull();
  });
});

describe("NewSavingsGoalDialog — switching ledgers (#1115)", () => {
  it("clears an Already saved amount typed for the previous ledger", () => {
    render(
      <NewSavingsGoalDialog
        freeMoney={500}
        ledgerPicker={{
          ledgerId: "ledger-general",
          ledgers: LEDGERS,
          onLedgerChange: vi.fn(),
        }}
        open
        onOpenChange={vi.fn()}
        onSubmit={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    const saved = screen.getByLabelText<HTMLInputElement>(
      optionalLabelText(ALREADY_SAVED_FIELD_COPY.label),
    );
    fireEvent.change(saved, { target: { value: "200" } });
    fireEvent.change(screen.getByLabelText(GOAL_LEDGER_FIELD_COPY.label), {
      target: { value: "ledger-cars" },
    });
    expect(saved.value).toBe("");
  });
});
