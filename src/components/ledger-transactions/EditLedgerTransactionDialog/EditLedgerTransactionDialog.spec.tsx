import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import {
  EditLedgerTransactionDialog,
  type EditLedgerTransactionDialogProps,
} from "@/components/ledger-transactions/EditLedgerTransactionDialog";
import { EDIT_TRANSACTION_DIALOG_COPY as COPY } from "@/components/ledger-transactions/EditTransactionDialog";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

afterEach(cleanup);

const { bill: phone } = makeBillEntry({
  bill: {
    bill: { nextDueOn: "2027-03-15" },
    id: "phone",
    name: "Phone",
    periodAmount: 60,
  },
});
const fuel = { id: "fuel", kind: "budget" as const, name: "Fuel" };

function makePayment(
  parts: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    amount: 60,
    billDueOn: "2027-01-15",
    createdAt: new Date("2027-01-01T12:00:00Z"),
    date: "2027-01-15",
    description: "Phone",
    estimated: true,
    goalId: "phone",
    id: "phone_2027-01-15",
    ledgerId: "home",
    order: "a0",
    type: BudgetLedgerTransactionType.Expense,
    ...parts,
  };
}

function renderDialog(
  transaction: BudgetLedgerTransaction,
  {
    scheduled = [transaction],
    ...props
  }: Partial<EditLedgerTransactionDialogProps> & {
    scheduled?: BudgetLedgerTransaction[];
  } = {},
) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <EditLedgerTransactionDialog
      isSubmitting={false}
      onClose={vi.fn()}
      onSubmit={onSubmit}
      outcomeInput={{
        posted: [],
        postedThrough: "2027-01-02",
        records: [phone],
        scheduled,
      }}
      shownRecords={[phone]}
      transaction={transaction}
      {...props}
    />,
  );
  return { onSubmit };
}

function enterAmount(value: string) {
  fireEvent.change(screen.getByLabelText(COPY.amountLabel), {
    target: { value },
  });
}

describe("EditLedgerTransactionDialog", () => {
  it("saves a Bill payment's actual amount, leaving its Bill as it is", () => {
    const { onSubmit } = renderDialog(makePayment(), { budgetOptions: [fuel] });
    enterAmount("72.4");
    fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
      amount: 72.4,
      date: "2027-01-15",
      description: "Phone",
      notes: "",
      shownAmount: 60,
    });
  });

  it("says a varying Bill's later payments follow the new amount", () => {
    renderDialog(makePayment());
    enterAmount("72.4");
    expect(screen.getByText(COPY.billFollowsNote)).toBeDefined();
  });

  it("says nothing of later payments once one holds an actual amount", () => {
    const payment = makePayment();
    const laterActual = makePayment({
      billDueOn: "2027-02-15",
      date: "2027-02-15",
      estimated: undefined,
      id: "phone_2027-02-15",
    });
    renderDialog(payment, { scheduled: [payment, laterActual] });
    enterAmount("72.4");
    expect(screen.queryByText(COPY.billFollowsNote)).toBeNull();
  });

  it("offers the Budgets for an Expense that is no Bill's payment", () => {
    renderDialog(
      makePayment({
        billDueOn: undefined,
        estimated: undefined,
        goalId: undefined,
      }),
      { budgetOptions: [fuel] },
    );
    expect(
      screen.getByLabelText(optionalLabelText(COPY.budgetLabel)),
    ).toBeDefined();
  });
});
