import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_TRANSACTION_LIST_COPY as COPY } from "@/components/ledger-transactions/copy";
import { DeleteTransactionDialog } from "@/components/ledger-transactions/DeleteTransactionDialog";
import { SPEND_OUTCOME_NOTE_COPY } from "@/components/spend-outcome/SpendOutcomeNote";

afterEach(cleanup);

describe("DeleteTransactionDialog", () => {
  it("says the transaction will be deleted", () => {
    render(
      <DeleteTransactionDialog
        open
        onConfirm={vi.fn()}
        onOpenChange={vi.fn()}
      />,
    );
    expect(screen.getByText(COPY.deleteConfirmDescription)).toBeDefined();
  });

  describe("for a Bill's payment", () => {
    const renderSkip = () =>
      render(
        <DeleteTransactionDialog
          billName="Phone"
          open
          onConfirm={vi.fn()}
          onOpenChange={vi.fn()}
        />,
      );

    it("asks to skip the payment", () => {
      renderSkip();
      expect(screen.getByText(COPY.skipBillPaymentTitle)).toBeDefined();
    });

    it("skips with its own button", () => {
      renderSkip();
      expect(
        screen.getByRole("button", { name: COPY.skipBillPaymentButton }),
      ).toBeDefined();
    });
  });

  it("says deleting a Bill's payment skips it, and the Bill carries on", () => {
    render(
      <DeleteTransactionDialog
        billName="Phone"
        open
        onConfirm={vi.fn()}
        onOpenChange={vi.fn()}
      />,
    );
    expect(
      screen.getByText(COPY.skipBillPaymentDescription({ name: "Phone" })),
    ).toBeDefined();
  });

  it("names the goal of an expense that was a goal purchase", () => {
    render(
      <DeleteTransactionDialog
        goalName="Vacation"
        open
        onConfirm={vi.fn()}
        onOpenChange={vi.fn()}
      />,
    );
    expect(
      screen.getByText(COPY.deleteGoalPurchaseDescription("Vacation")),
    ).toBeDefined();
  });

  it("says when the expense's goal was deleted", () => {
    render(
      <DeleteTransactionDialog
        isGoalDeleted
        open
        onConfirm={vi.fn()}
        onOpenChange={vi.fn()}
      />,
    );
    expect(
      screen.getByText(COPY.deleteDeletedGoalPurchaseDescription),
    ).toBeDefined();
  });

  it("confirms the delete", () => {
    const onConfirm = vi.fn();
    render(
      <DeleteTransactionDialog
        open
        onConfirm={onConfirm}
        onOpenChange={vi.fn()}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: COPY.deleteConfirmButton }),
    );
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith();
  });

  it("warns when deleting takes the Ledger's cash below zero", () => {
    render(
      <DeleteTransactionDialog
        belowZero={120}
        open
        onConfirm={vi.fn()}
        onOpenChange={vi.fn()}
      />,
    );
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$120.00" }),
      ),
    ).toBeDefined();
  });

  it("still deletes a deposit it warns about", () => {
    const onConfirm = vi.fn();
    render(
      <DeleteTransactionDialog
        belowZero={120}
        open
        onConfirm={onConfirm}
        onOpenChange={vi.fn()}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: COPY.deleteConfirmButton }),
    );
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith();
  });

  it("says nothing of the cash when deleting leaves it at zero or above", () => {
    render(
      <DeleteTransactionDialog
        belowZero={0}
        open
        onConfirm={vi.fn()}
        onOpenChange={vi.fn()}
      />,
    );
    expect(screen.queryAllByRole("status")).toHaveLength(0);
  });
});
