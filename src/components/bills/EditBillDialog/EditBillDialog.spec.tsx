import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BILL_DELETE_DIALOG_COPY } from "@/components/bills/BillDeleteDialog";
import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { EditBillDialog } from "@/components/bills/EditBillDialog";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";

afterEach(cleanup);

const { bill, facts } = makeBillEntry();

function renderDialog() {
  const handlers = {
    onDelete: vi.fn(),
    onOpenChange: vi.fn(),
    onSubmit: vi.fn(() => Promise.resolve()),
  };
  render(
    <EditBillDialog
      accounts={[]}
      bill={bill}
      cards={[]}
      facts={facts}
      open
      {...handlers}
    />,
  );
  return handlers;
}

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const enterAmount = (value: string) =>
  fireEvent.change(screen.getByLabelText(BILL_DIALOG_COPY.amountLabel), {
    target: { value },
  });

describe("EditBillDialog", () => {
  it("starts from the stored Bill and saves what changed", async () => {
    const { onSubmit } = renderDialog();
    expect(
      screen.getByLabelText<HTMLInputElement>(BILL_DIALOG_COPY.nameLabel).value,
    ).toBe("Car Insurance");
    enterAmount("650");
    click(BILL_DIALOG_COPY.saveButton);
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ cadence: bill.cadence, periodAmount: 650 }),
      );
    });
  });

  it.each([
    ["shows for a lower amount", -1, true],
    ["stays away for the same amount", 0, false],
    ["stays away for a higher amount", 1, false],
  ])("the note on money going back %s", (_, change, isShown) => {
    renderDialog();
    enterAmount(String((bill.periodAmount ?? 0) + change));
    expect(screen.queryByText(BILL_DIALOG_COPY.needsLessNote) !== null).toBe(
      isShown,
    );
  });

  it.each([
    ["repeat", BILL_DIALOG_COPY.repeatLabel, "month"],
    ["due day", BILL_DIALOG_COPY.nextDueLabel, "2027-06-03"],
  ])("the note on money going back shows for another %s", (_, label, value) => {
    renderDialog();
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
    screen.getByText(BILL_DIALOG_COPY.needsLessNote);
  });

  it("asks before it deletes the Bill", () => {
    const { onDelete } = renderDialog();
    click(BILL_DIALOG_COPY.deleteButton);
    expect(screen.getByText(BILL_DELETE_DIALOG_COPY.title)).toBeDefined();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("deletes the Bill once confirmed, saving nothing", () => {
    const { onDelete, onOpenChange, onSubmit } = renderDialog();
    click(BILL_DIALOG_COPY.deleteButton);
    click(BILL_DELETE_DIALOG_COPY.confirmButton);
    expect(onDelete).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("keeps what was typed when the delete is cancelled", async () => {
    const { onDelete, onOpenChange } = renderDialog();
    enterAmount("650");
    click(BILL_DIALOG_COPY.deleteButton);
    // The form behind is hidden from the roles, so this is the confirmation's.
    click(BILL_DELETE_DIALOG_COPY.cancelButton);
    await waitFor(() => {
      expect(screen.queryByText(BILL_DELETE_DIALOG_COPY.title)).toBeNull();
    });
    expect(
      screen.getByLabelText<HTMLInputElement>(BILL_DIALOG_COPY.amountLabel)
        .value,
    ).toBe("650");
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();
  });
});
