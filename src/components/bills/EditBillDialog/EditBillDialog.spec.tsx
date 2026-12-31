import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { EditBillDialog } from "@/components/bills/EditBillDialog";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";

afterEach(cleanup);

describe("EditBillDialog", () => {
  it("starts from the stored Bill and saves what changed", async () => {
    const { bill, facts } = makeBillEntry();
    const onSubmit = vi.fn(() => Promise.resolve());
    render(
      <EditBillDialog
        accounts={[]}
        bill={bill}
        cards={[]}
        facts={facts}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
        open
      />,
    );
    expect(
      screen.getByLabelText<HTMLInputElement>(BILL_DIALOG_COPY.nameLabel).value,
    ).toBe("Car Insurance");
    fireEvent.change(screen.getByLabelText(BILL_DIALOG_COPY.amountLabel), {
      target: { value: "650" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: BILL_DIALOG_COPY.saveButton }),
    );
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
    const { bill, facts } = makeBillEntry();
    render(
      <EditBillDialog
        accounts={[]}
        bill={bill}
        cards={[]}
        facts={facts}
        onOpenChange={vi.fn()}
        onSubmit={vi.fn()}
        open
      />,
    );
    fireEvent.change(screen.getByLabelText(BILL_DIALOG_COPY.amountLabel), {
      target: { value: String((bill.periodAmount ?? 0) + change) },
    });
    expect(screen.queryByText(BILL_DIALOG_COPY.needsLessNote) !== null).toBe(
      isShown,
    );
  });

  it.each([
    ["repeat", BILL_DIALOG_COPY.repeatLabel, "month"],
    ["due day", BILL_DIALOG_COPY.nextDueLabel, "2027-06-03"],
  ])("the note on money going back shows for another %s", (_, label, value) => {
    const { bill, facts } = makeBillEntry();
    render(
      <EditBillDialog
        accounts={[]}
        bill={bill}
        cards={[]}
        facts={facts}
        onOpenChange={vi.fn()}
        onSubmit={vi.fn()}
        open
      />,
    );
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
    screen.getByText(BILL_DIALOG_COPY.needsLessNote);
  });
});
