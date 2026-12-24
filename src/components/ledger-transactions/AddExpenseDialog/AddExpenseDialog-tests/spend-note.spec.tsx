import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import {
  ADD_EXPENSE_DIALOG_COPY,
  AddExpenseDialog,
  type AddExpenseDialogProps,
} from "@/components/ledger-transactions/AddExpenseDialog";
import { SPEND_OUTCOME_NOTE_COPY } from "@/components/spend-outcome/SpendOutcomeNote";
import { makeSpendLedger } from "@/lib/ledgers/spend-outcome-tests/fixtures";

afterEach(cleanup);

const budgets = [
  {
    createdAt: "2026-01-01",
    id: "food",
    kind: "budget" as const,
    name: "Supermarket",
  },
];

function renderDialog(props: Partial<AddExpenseDialogProps> = {}) {
  render(
    <AddExpenseDialog
      open={true}
      onSubmit={vi.fn()}
      onClose={vi.fn()}
      isSubmitting={false}
      budgets={budgets}
      budgetAvailable={{ amounts: { food: 400 }, month: "2026-12" }}
      ledgerSpend={makeSpendLedger(80, 50)}
      {...props}
    />,
  );
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function spend(amount: string, { date = "2026-12-10", budget = "" } = {}) {
  fill(ADD_EXPENSE_DIALOG_COPY.dateLabel, date);
  fill(ADD_EXPENSE_DIALOG_COPY.amountLabel, amount);
  fill(optionalLabelText(ADD_EXPENSE_DIALOG_COPY.budgetLabel), budget);
}

describe("AddExpenseDialog spend note", () => {
  it("says nothing for a spend that cash covers", () => {
    renderDialog();
    spend("30");
    expect(screen.queryAllByRole("status")).toHaveLength(0);
  });

  it("notes what comes from the Ledger's Investments", () => {
    renderDialog();
    spend("100");
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.fromInvested({ amount: "$20.00" }),
      ),
    ).toBeDefined();
  });

  it("warns when the spend takes cash below zero", () => {
    renderDialog();
    spend("170");
    expect(
      screen.getByText(SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$40.00" })),
    ).toBeDefined();
  });

  it("notes the picked Budget going over", () => {
    renderDialog();
    spend("450", { budget: "food" });
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.budgetOver({
          amount: "$50.00",
          budget: "Supermarket",
        }),
      ),
    ).toBeDefined();
  });

  it("leaves a spend in another month unchecked against the Budget", () => {
    renderDialog({ ledgerSpend: makeSpendLedger(1000) });
    spend("450", { budget: "food", date: "2027-01-10" });
    expect(screen.queryAllByRole("status")).toHaveLength(0);
  });

  it("still notes the Budget going over while the Ledger isn't read", () => {
    renderDialog({ ledgerSpend: undefined });
    spend("450", { budget: "food" });
    expect(screen.getAllByRole("status")).toHaveLength(1);
  });

  it("ties the note to the amount input", () => {
    renderDialog();
    spend("170");
    const noteId =
      screen
        .getByLabelText(ADD_EXPENSE_DIALOG_COPY.amountLabel)
        .getAttribute("aria-describedby")
        ?.split(" ")
        .at(-1) ?? "";
    expect(document.getElementById(noteId)?.textContent).toBe(
      SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$40.00" }),
    );
  });
});
