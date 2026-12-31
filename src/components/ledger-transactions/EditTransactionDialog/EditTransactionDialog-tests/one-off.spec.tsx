import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import {
  EDIT_TRANSACTION_DIALOG_COPY as COPY,
  EditTransactionDialog,
  oneOffChoiceFor,
} from "@/components/ledger-transactions/EditTransactionDialog";
import { ONE_OFF_DEPOSIT_FIELD_COPY } from "@/components/ledger-transactions/OneOffDepositField";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

afterEach(cleanup);

const goals = [{ id: "italy", name: "Italy", kind: "goal" as const }];

interface RenderProps {
  offersOneOff?: boolean;
  initialOneOff?: boolean;
  initialGoalId?: string;
  goals?: typeof goals;
}

function renderDialog(props: RenderProps = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <EditTransactionDialog
      open
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      isSubmitting={false}
      initialDate="2026-03-09"
      initialAmount={500}
      initialDescription="Bonus"
      goals={goals}
      {...props}
    />,
  );
  return onSubmit;
}

function oneOffBox() {
  return screen.queryByLabelText<HTMLInputElement>(
    ONE_OFF_DEPOSIT_FIELD_COPY.label,
  );
}

function toggleOneOff() {
  fireEvent.click(screen.getByLabelText(ONE_OFF_DEPOSIT_FIELD_COPY.label));
}

function pick(goalId: string) {
  fireEvent.change(screen.getByLabelText(optionalLabelText(COPY.goalLabel)), {
    target: { value: goalId },
  });
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
}

const savedFields = {
  date: "2026-03-09",
  amount: 500,
  description: "Bonus",
  notes: "",
  shownAmount: 500,
};

describe("EditTransactionDialog — one-off", () => {
  it("offers no mark unless asked to", () => {
    renderDialog();
    expect(oneOffBox()).toBeNull();
  });

  it("starts from the stored mark", () => {
    renderDialog({ offersOneOff: true, initialOneOff: true });
    expect(oneOffBox()?.checked).toBe(true);
  });

  it("hides the mark on a deposit for one goal", () => {
    renderDialog({ offersOneOff: true, initialGoalId: "italy" });
    expect(oneOffBox()).toBeNull();
  });

  it("hides the mark on a deposit for one goal while no goals are offered", () => {
    renderDialog({
      offersOneOff: true,
      initialGoalId: "italy",
      goals: undefined,
    });
    expect(oneOffBox()).toBeNull();
  });

  it("sends nothing when the mark is left alone", async () => {
    const onSubmit = renderDialog({ offersOneOff: true, initialOneOff: true });
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(savedFields);
    });
  });

  it("sets the mark with oneOff", async () => {
    const onSubmit = renderDialog({ offersOneOff: true });
    toggleOneOff();
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ ...savedFields, kind: "oneOff" });
    });
  });

  it("clears the mark with null", async () => {
    const onSubmit = renderDialog({ offersOneOff: true, initialOneOff: true });
    toggleOneOff();
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ ...savedFields, kind: null });
    });
  });

  it("clears the mark when a goal is chosen", async () => {
    const onSubmit = renderDialog({ offersOneOff: true, initialOneOff: true });
    pick("italy");
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        ...savedFields,
        earmarkGoalId: "italy",
        kind: null,
      });
    });
  });
});

describe("oneOffChoiceFor", () => {
  it("offers the mark on a plain deposit", () => {
    expect(
      oneOffChoiceFor({ type: BudgetLedgerTransactionType.Deposit }),
    ).toEqual({ offersOneOff: true, initialOneOff: false });
  });

  it("starts from a stored one-off kind", () => {
    expect(
      oneOffChoiceFor({
        type: BudgetLedgerTransactionType.Deposit,
        kind: "oneOff",
      }),
    ).toEqual({ offersOneOff: true, initialOneOff: true });
  });

  it("offers none on a starting balance", () => {
    expect(
      oneOffChoiceFor({
        type: BudgetLedgerTransactionType.Deposit,
        kind: "startingBalance",
      }),
    ).toEqual({});
  });

  it("offers none on an expense", () => {
    expect(
      oneOffChoiceFor({ type: BudgetLedgerTransactionType.Expense }),
    ).toEqual({});
  });

  it("offers none on a goal transfer", () => {
    expect(
      oneOffChoiceFor({
        type: BudgetLedgerTransactionType.Deposit,
        transferId: "t1",
      }),
    ).toEqual({});
  });
});
