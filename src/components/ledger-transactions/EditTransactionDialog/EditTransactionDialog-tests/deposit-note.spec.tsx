import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EDIT_TRANSACTION_DIALOG_COPY as COPY,
  EditTransactionDialog,
} from "@/components/ledger-transactions/EditTransactionDialog";
import { SPEND_OUTCOME_NOTE_COPY } from "@/components/spend-outcome/SpendOutcomeNote";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { makeSpendTransaction } from "@/lib/ledgers/spend-outcome-tests/fixtures";

afterEach(cleanup);

const setAside = {
  ...makeSpendTransaction(
    BudgetLedgerTransactionType.Deposit,
    300,
    "2026-12-01",
  ),
  id: "set-aside",
};

/** Editing a $300 deposit on a ledger that has spent $220 of it. */
function renderDialog() {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <EditTransactionDialog
      open
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      isSubmitting={false}
      initialDate="2026-12-01"
      initialAmount={300}
      initialDescription="Monthly set-aside"
      depositChange={{
        depositId: "set-aside",
        ledger: {
          ledger: {},
          posted: [
            setAside,
            makeSpendTransaction(
              BudgetLedgerTransactionType.Expense,
              220,
              "2026-12-10",
            ),
          ],
          postedThrough: "2026-12-28",
          scheduled: [],
        },
      }}
    />,
  );
  return onSubmit;
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("EditTransactionDialog deposit note", () => {
  it("says nothing for a deposit left as it was", () => {
    renderDialog();
    expect(screen.queryAllByRole("status")).toHaveLength(0);
  });

  it("warns when a lower amount takes cash below zero", () => {
    renderDialog();
    fill(COPY.amountLabel, "100");
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$120.00" }),
      ),
    ).toBeDefined();
  });

  it("says nothing while cash stays at zero or above", () => {
    renderDialog();
    fill(COPY.amountLabel, "250");
    expect(screen.queryAllByRole("status")).toHaveLength(0);
  });

  it("warns when a later date leaves the spend before it short", () => {
    renderDialog();
    fill(COPY.dateLabel, "2027-01-05");
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$220.00" }),
      ),
    ).toBeDefined();
  });

  it("still saves a deposit it warns about", async () => {
    const onSubmit = renderDialog();
    fill(COPY.amountLabel, "100");
    fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 100 }),
      );
    });
  });
});
