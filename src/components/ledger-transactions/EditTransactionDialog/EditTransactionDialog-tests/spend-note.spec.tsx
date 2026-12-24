import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import {
  EDIT_TRANSACTION_DIALOG_COPY as COPY,
  EditTransactionDialog,
  type EditTransactionDialogProps,
} from "@/components/ledger-transactions/EditTransactionDialog";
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

/**
 * Editing a $40 expense on a ledger that, without it, holds $80 cash and $50
 * invested, with $400 left in the Supermarket Budget this month.
 */
function renderDialog(props: Partial<EditTransactionDialogProps> = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <EditTransactionDialog
      open
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      isSubmitting={false}
      initialDate="2026-12-10"
      initialAmount={40}
      initialDescription="Groceries"
      budgets={budgets}
      budgetAvailable={{ amounts: { food: 400 }, month: "2026-12" }}
      ledgerSpend={makeSpendLedger(80, 50)}
      {...props}
    />,
  );
  return onSubmit;
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("EditTransactionDialog spend note", () => {
  it("says nothing for an expense left as it was", () => {
    // Without the expense the ledger is already short: unchanged, the user
    // has seen what it does.
    renderDialog({
      initialBudgetId: "food",
      budgetAvailable: { amounts: { food: 10 }, month: "2026-12" },
      ledgerSpend: makeSpendLedger(20),
    });
    expect(screen.queryAllByRole("status")).toHaveLength(0);
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
  });

  it("notes what a larger amount takes from the Ledger's Investments", () => {
    renderDialog();
    fill(COPY.amountLabel, "100");
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.fromInvested({ amount: "$20.00" }),
      ),
    ).toBeDefined();
  });

  it("warns when a larger amount takes cash below zero", () => {
    renderDialog();
    fill(COPY.amountLabel, "170");
    expect(
      screen.getByText(SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$40.00" })),
    ).toBeDefined();
  });

  it("notes a newly picked Budget going over, right under its select", () => {
    renderDialog({ initialAmount: 450, ledgerSpend: makeSpendLedger(1000) });
    const select = screen.getByLabelText(optionalLabelText(COPY.budgetLabel));
    fireEvent.change(select, { target: { value: "food" } });
    const note = screen.getByText(
      SPEND_OUTCOME_NOTE_COPY.budgetOver({
        amount: "$50.00",
        budget: "Supermarket",
      }),
    );
    // No field sits between the select and the note.
    const fields = [
      ...document.querySelectorAll("input, select, textarea, button"),
    ];
    const between = fields.filter(
      (field) =>
        select.compareDocumentPosition(field) &
          Node.DOCUMENT_POSITION_FOLLOWING &&
        note.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_PRECEDING,
    );
    expect(between).toEqual([]);
  });

  it("checks an expense moved into this month against its Budget", () => {
    renderDialog({
      budgetAvailable: { amounts: { food: 10 }, month: "2026-12" },
      initialBudgetId: "food",
      initialDate: "2026-11-20",
      ledgerSpend: makeSpendLedger(1000),
    });
    fill(COPY.dateLabel, "2026-12-10");
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.budgetOver({
          amount: "$30.00",
          budget: "Supermarket",
        }),
      ),
    ).toBeDefined();
  });

  it("still saves an expense it warns about", async () => {
    const onSubmit = renderDialog();
    fill(COPY.amountLabel, "170");
    fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 170 }),
      );
    });
  });

  it("ties the note to the amount input", () => {
    renderDialog();
    fill(COPY.amountLabel, "170");
    const noteId =
      screen
        .getByLabelText(COPY.amountLabel)
        .getAttribute("aria-describedby")
        ?.split(" ")
        .at(-1) ?? "";
    expect(document.getElementById(noteId)?.textContent).toBe(
      SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$40.00" }),
    );
  });
});
